import { Injectable, NotFoundException } from "@nestjs/common"

import { PrismaService } from "../prisma/prisma.service.js"
import { scopedDb } from "../prisma/scoped-db.js"
import { Prisma } from "../../generated/prisma/index.js"
import { PAGE_CATEGORIES } from "../common/page-categories.js"
import type { PageCategory } from "../common/page-categories.js"
import { parseFeedStatus } from "./notifications.validation.js"
import type { ChangeFeedbackInput, FeedStatus } from "./notifications.validation.js"

const PAGE_SIZE = 20
const CHANGE_PRIORITIES = ["low", "medium", "high", "critical"] as const

type ChangeRow = {
  id: string
  category: PageCategory
  priority: string
  summary: string
  whyItMatters: string
  recommendedAction: string
  recommendedActions: string[]
  aiModelUsed: string | null
  diffExcerpt: string | null
  extractedFacts: unknown
  sourceUrl: string | null
  createdAt: Date
  competitorName: string
  pageUrl: string
  pageLabel: string | null
  feedback: "useful" | "dismissed" | null
}

export type NotificationsQuery = {
  page?: string
  competitor_id?: string
  category?: string
  priority?: string
  q?: string
  status?: string
}

export type FeedCounts = { review: number; useful: number; dismissed: number; all: number }

/** The `feedback` column holds the triage state, so each bucket is one
 * predicate on it. "all" adds nothing, which is why it has no entry. */
const STATUS_CONDITION: Record<Exclude<FeedStatus, "all">, Prisma.Sql> = {
  review: Prisma.sql`ce.feedback IS NULL`,
  useful: Prisma.sql`ce.feedback = 'useful'`,
  dismissed: Prisma.sql`ce.feedback = 'dismissed'`,
}

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The feed, read as a triage inbox: one bucket at a time, with the size of
   * every bucket alongside it so the tabs can be labelled without a second
   * round trip. The raw-SQL join and full-text search are unchanged; the
   * status predicate is what selects the bucket. */
  async list(workspaceId: string, params: NotificationsQuery) {
    const competitors = await scopedDb(this.prisma, workspaceId).competitor.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    })

    const page = Number(params.page ?? "0")
    const offset = page * PAGE_SIZE
    const status = parseFeedStatus(params.status)

    const category = PAGE_CATEGORIES.find((c) => c === params.category)
    const priority = CHANGE_PRIORITIES.find((p) => p === params.priority)

    // Everything except the triage state. The bucket counts are taken against
    // these alone, so each tab reports what it would show under the filters
    // that are actually set rather than a workspace-wide total.
    const filters = [Prisma.sql`ce.workspace_id = ${workspaceId}::uuid`]
    if (params.competitor_id) {
      filters.push(Prisma.sql`ce.competitor_id = ${params.competitor_id}::uuid`)
    }
    if (category) filters.push(Prisma.sql`ce.category = ${category}::page_category`)
    if (priority) filters.push(Prisma.sql`ce.priority = ${priority}::change_priority`)
    if (params.q) {
      filters.push(Prisma.sql`ce.search_vector @@ websearch_to_tsquery('english', ${params.q})`)
    }
    const filterClause = Prisma.join(filters, " AND ")

    const whereClause =
      status === "all"
        ? filterClause
        : Prisma.join([filterClause, STATUS_CONDITION[status]], " AND ")

    const [changes, countsResult] = await Promise.all([
      this.prisma.$queryRaw<ChangeRow[]>`
        SELECT
          ce.id, ce.category, ce.priority, ce.summary,
          ce.why_it_matters AS "whyItMatters",
          ce.recommended_action AS "recommendedAction",
          COALESCE(ce.recommended_actions, ARRAY[]::text[]) AS "recommendedActions",
          ce.ai_model_used AS "aiModelUsed",
          ce.diff_excerpt AS "diffExcerpt",
          ce.extracted_facts AS "extractedFacts",
          ce.source_url AS "sourceUrl",
          ce.created_at AS "createdAt",
          ce.feedback,
          c.name AS "competitorName",
          tp.url AS "pageUrl",
          tp.label AS "pageLabel"
        FROM change_events ce
        JOIN competitors c ON c.id = ce.competitor_id
        JOIN tracked_pages tp ON tp.id = ce.tracked_page_id
        WHERE ${whereClause}
        ORDER BY ce.created_at DESC
        LIMIT ${PAGE_SIZE} OFFSET ${offset}
      `,
      // One grouped pass for all four numbers, in place of the count query
      // this replaces: a second scan per bucket would read the same rows.
      this.prisma.$queryRaw<
        { review: bigint; useful: bigint; dismissed: bigint; all: bigint }[]
      >`
        SELECT
          count(*) FILTER (WHERE ce.feedback IS NULL)::bigint AS review,
          count(*) FILTER (WHERE ce.feedback = 'useful')::bigint AS useful,
          count(*) FILTER (WHERE ce.feedback = 'dismissed')::bigint AS dismissed,
          count(*)::bigint AS all
        FROM change_events ce
        WHERE ${filterClause}
      `,
    ])

    const row = countsResult[0]
    const counts: FeedCounts = {
      review: Number(row?.review ?? 0),
      useful: Number(row?.useful ?? 0),
      dismissed: Number(row?.dismissed ?? 0),
      all: Number(row?.all ?? 0),
    }

    return { competitors, changes, count: counts[status], counts, status, page, pageSize: PAGE_SIZE }
  }

  /** Records that someone has triaged a change, or clears that when
   * `feedback` is null. Written through the scoped client, so a change id from
   * another workspace matches nothing and reads as not found. */
  async setFeedback(
    workspaceId: string,
    changeId: string,
    userId: string,
    { feedback }: ChangeFeedbackInput
  ) {
    const { count } = await scopedDb(this.prisma, workspaceId).changeEvent.updateMany({
      where: { id: changeId },
      data:
        feedback === null
          ? { feedback: null, feedbackBy: null, feedbackAt: null }
          : { feedback, feedbackBy: userId, feedbackAt: new Date() },
    })
    if (count === 0) throw new NotFoundException("Change not found")

    return { id: changeId, feedback }
  }

  async search(workspaceId: string, query: string) {
    if (query.trim().length < 1) return { hits: [] }

    const db = scopedDb(this.prisma, workspaceId)

    const [competitors, pages, changes] = await Promise.all([
      db.competitor.findMany({
        where: {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { domain: { contains: query, mode: "insensitive" } },
          ],
        },
        select: { id: true, name: true, domain: true },
        take: 5,
      }),
      db.trackedPage.findMany({
        where: {
          isRemoved: false,
          OR: [
            { label: { contains: query, mode: "insensitive" } },
            { url: { contains: query, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          url: true,
          label: true,
          competitorId: true,
          competitor: { select: { name: true } },
        },
        take: 5,
      }),
      db.changeEvent.findMany({
        where: { summary: { contains: query, mode: "insensitive" } },
        select: { id: true, summary: true, competitor: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
    ])

    const seenChanges = new Set<string>()
    const uniqueChanges = changes
      .filter((change) => {
        const key = `${change.competitor.name}::${change.summary.toLowerCase()}`
        if (seenChanges.has(key)) return false
        seenChanges.add(key)
        return true
      })
      .slice(0, 5)

    const hits = [
      ...competitors.map((c) => ({
        id: c.id,
        type: "competitor" as const,
        title: c.name,
        subtitle: c.domain,
        href: `/competitors/${c.id}`,
      })),
      ...pages.map((p) => ({
        id: p.id,
        type: "page" as const,
        title: p.label || p.url,
        subtitle: p.competitor.name,
        href: `/competitors/${p.competitorId}`,
      })),
      ...uniqueChanges.map((c) => ({
        id: c.id,
        type: "change" as const,
        title: c.summary,
        subtitle: c.competitor.name,
        // Searching is a deliberate hunt for one change, so it lands on the
        // bucket that holds every change rather than the review queue, where
        // an already-triaged hit would be missing.
        href: `/notifications?status=all&q=${encodeURIComponent(query)}`,
      })),
    ]

    return { hits }
  }
}
