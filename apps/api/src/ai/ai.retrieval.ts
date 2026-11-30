import { Prisma } from "../../generated/prisma/index.js"

import type { PrismaService } from "../prisma/prisma.service.js"

/** How much ground to give the model. Enough to answer a specific question
 * about one competitor, short enough to leave room for the answer. */
const RETRIEVED_LIMIT = 14
const RECENT_FILL_LIMIT = 10
const COMPETITOR_LIMIT = 40

export type RetrievedChange = {
  id: string
  competitorId: string
  competitorName: string
  summary: string
  whyItMatters: string
  recommendedAction: string
  priority: string
  category: string
  createdAt: Date
  pageUrl: string | null
}

export type CompetitorRollup = {
  id: string
  name: string
  domain: string
  isActive: boolean
  changeCount: number
  urgentCount: number
  lastChangeAt: Date | null
}

export type WorkspaceContext = {
  competitors: CompetitorRollup[]
  changes: RetrievedChange[]
  totalChanges: number
}

/**
 * Builds an OR tsquery from a question.
 *
 * The obvious choice, websearch_to_tsquery, ANDs the terms: "pricing
 * changes" becomes 'pricing' & 'chang', which requires both words in the
 * same change and in practice matches nothing. ORing the terms lets
 * ts_rank do the work it is for — a change mentioning three of the asked
 * words outranks one mentioning a single word.
 *
 * Terms are reduced to letters and digits because to_tsquery parses its
 * input as an expression and throws on stray operators. A question made
 * entirely of stop words yields an empty query, which Postgres ignores and
 * matches nothing, so retrieval falls through to recency.
 */
/**
 * Finds which tracked competitors, if any, the question is actually about,
 * matching on name or domain as a whole word. Full-text search alone ranks
 * by term overlap, so a generic question ("pricing changes") can surface a
 * change from a competitor nobody asked about just because it mentions
 * "pricing" more prominently. When the question names specific competitors,
 * retrieval is scoped to only those, so the model is never shown — and can't
 * wander into talking about — a competitor the user didn't ask about.
 */
function matchCompetitors(question: string, competitors: CompetitorRollup[]): CompetitorRollup[] {
  const lower = question.toLowerCase()
  return competitors.filter((c) => {
    const name = c.name.toLowerCase()
    const domain = c.domain.toLowerCase().replace(/^www\./, "")
    const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    return (
      new RegExp(`\\b${escaped(name)}\\b`).test(lower) ||
      new RegExp(`\\b${escaped(domain)}\\b`).test(lower)
    )
  })
}

function toSearchQuery(question: string): string | null {
  const terms = question
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2)
    .slice(0, 12)

  return terms.length > 0 ? terms.join(" | ") : null
}

/**
 * Pulls the slice of a workspace that bears on one question, rather than a
 * fixed window of whatever happened most recently. Asking "what did Acme
 * change about pricing" against a blind dump of the last 25 events usually
 * surfaces none of them; ranked full-text search surfaces the ones that
 * mention it, and recency only fills what is left over.
 *
 * Every query here is raw SQL, which bypasses the scoped-db guard that
 * normally injects the tenant filter, so each one states `workspace_id`
 * itself. Nothing in this file may be given a workspace it was not handed.
 */
export async function retrieveWorkspaceContext(
  prisma: PrismaService,
  workspaceId: string,
  question: string
): Promise<WorkspaceContext> {
  const terms = toSearchQuery(question)

  const allCompetitors = await prisma.$queryRaw<CompetitorRollup[]>`
    SELECT
      c.id,
      c.name,
      c.domain,
      c.is_active AS "isActive",
      COUNT(ce.id)::int AS "changeCount",
      COUNT(ce.id) FILTER (WHERE ce.priority IN ('high', 'critical'))::int AS "urgentCount",
      MAX(ce.created_at) AS "lastChangeAt"
    FROM competitors c
    LEFT JOIN change_events ce
      ON ce.competitor_id = c.id AND ce.workspace_id = ${workspaceId}::uuid
    WHERE c.workspace_id = ${workspaceId}::uuid
    GROUP BY c.id, c.name, c.domain, c.is_active
    ORDER BY MAX(ce.created_at) DESC NULLS LAST, c.name ASC
    LIMIT ${COMPETITOR_LIMIT}
  `

  const [{ count: totalChanges }] = await prisma.$queryRaw<{ count: number }[]>`
    SELECT COUNT(*)::int AS count
    FROM change_events
    WHERE workspace_id = ${workspaceId}::uuid
  `

  const selectChange = Prisma.sql`
    SELECT
      ce.id,
      ce.competitor_id AS "competitorId",
      c.name AS "competitorName",
      ce.summary,
      ce.why_it_matters AS "whyItMatters",
      ce.recommended_action AS "recommendedAction",
      ce.priority::text AS priority,
      ce.category::text AS category,
      ce.created_at AS "createdAt",
      tp.url AS "pageUrl"
    FROM change_events ce
    JOIN competitors c ON c.id = ce.competitor_id
    LEFT JOIN tracked_pages tp ON tp.id = ce.tracked_page_id
  `

  // When the question names specific competitors, every query below is
  // confined to them — including the recency fallback — so a vague or
  // partially-matching question can't pull in a change from a competitor
  // nobody asked about.
  const mentioned = matchCompetitors(question, allCompetitors)
  const competitorFilter = mentioned.length
    ? Prisma.sql`AND ce.competitor_id = ANY(${mentioned.map((c) => c.id)}::uuid[])`
    : Prisma.empty

  const matched = terms
    ? await prisma.$queryRaw<RetrievedChange[]>`
        ${selectChange}
        WHERE ce.workspace_id = ${workspaceId}::uuid
          AND ce.search_vector @@ to_tsquery('english', ${terms})
          ${competitorFilter}
        ORDER BY
          ts_rank(ce.search_vector, to_tsquery('english', ${terms})) DESC,
          -- Among equally relevant matches, the ones worth interrupting
          -- someone for come first; generic filler sinks.
          CASE ce.priority WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END ASC,
          ce.created_at DESC
        LIMIT ${RETRIEVED_LIMIT}
      `
    : []

  // Recency fills whatever the search did not, so a vague question ("what
  // should I look at?") still lands on real events instead of nothing.
  const matchedIds = matched.map((change) => change.id)
  const recent = await prisma.$queryRaw<RetrievedChange[]>`
    ${selectChange}
    WHERE ce.workspace_id = ${workspaceId}::uuid
      ${matchedIds.length ? Prisma.sql`AND ce.id <> ALL(${matchedIds}::uuid[])` : Prisma.empty}
      ${competitorFilter}
    ORDER BY
      CASE ce.priority WHEN 'critical' THEN 0 WHEN 'high' THEN 1 ELSE 2 END ASC,
      ce.created_at DESC
    LIMIT ${RECENT_FILL_LIMIT}
  `

  return { competitors: allCompetitors, changes: [...matched, ...recent], totalChanges }
}
