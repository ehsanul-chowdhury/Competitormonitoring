import { Injectable } from "@nestjs/common"

import { PrismaService } from "../prisma/prisma.service.js"
import { scopedDb } from "../prisma/scoped-db.js"
import { askClaude, isAiConfigured } from "./lib/anthropic.js"
import type { ChatMessage } from "./lib/anthropic.js"
import { suggestCompetitors } from "./lib/suggest-competitors.js"
import { retrieveWorkspaceContext, type WorkspaceContext } from "./ai.retrieval.js"
import type { CompetitorSuggestionsInput } from "./ai.validation.js"

const PLACEHOLDER_REPLY =
  "I'm not connected to an AI model yet. Add an Anthropic API key to enable real answers here."

export type ChatSource = {
  marker: number
  changeId: string
  competitorId: string
  competitorName: string
  summary: string
  priority: string
  createdAt: Date
}

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10)
}

function buildPrompt(workspaceName: string, context: WorkspaceContext) {
  const { competitors, changes, totalChanges } = context

  const competitorLines = competitors.length
    ? competitors
        .map((c) => {
          const last = c.lastChangeAt ? `last change ${formatDate(c.lastChangeAt)}` : "no changes yet"
          const urgent = c.urgentCount > 0 ? `, ${c.urgentCount} high/critical` : ""
          return `- ${c.name} (${c.domain})${c.isActive ? "" : " [paused]"} — ${c.changeCount} changes${urgent}, ${last}`
        })
        .join("\n")
    : "(no competitors tracked yet)"

  // Numbered so the model has something stable to cite. The numbers are the
  // contract between the prompt and the citation chips in the UI.
  const changeLines = changes.length
    ? changes
        .map(
          (c, index) =>
            `[${index + 1}] ${formatDate(c.createdAt)} · ${c.competitorName} · ${c.priority}/${c.category}\n    What changed: ${c.summary}\n    Why it matters: ${c.whyItMatters}\n    Recommended: ${c.recommendedAction}${c.pageUrl ? `\n    Page: ${c.pageUrl}` : ""}`
        )
        .join("\n")
    : "(no changes detected yet)"

  return `You are the IntelFlock analyst for the "${workspaceName}" workspace. You help this team understand what their tracked competitors are doing and what to do about it.

Rules:
- Answer only from the data below. If it is not there, say so plainly and suggest what would need to be tracked to answer it.
- If the question names a specific competitor, answer about that competitor only. Do not bring in another competitor's changes unless the question is explicitly comparative or asks across all competitors.
- Cite the evidence for every factual claim using its bracket number, like [3]. Cite the specific change, not a range. A number you attach to a citation must appear in that change's own text — never average, round, or otherwise recompute a figure from it and present the result as if it were the cited fact.
- Lead with the answer. Then the reasoning. Keep it tight — short paragraphs or bullets, no preamble.
- When the team asks what to do, give a concrete next step tied to a specific change, not generic advice.
- Never invent competitors, dates, numbers, or pages. ${totalChanges} changes exist in total; you are shown the ones relevant to this question.
- If you want to offer your own estimate or calculation (e.g. a blended cost), say explicitly that it's your estimate and show the inputs with their citations — never state a derived number as a bare fact with a single citation.

Tracked competitors (${competitors.length}):
${competitorLines}

Relevant changes:
${changeLines}`
}

@Injectable()
export class AiService {
  constructor(private readonly prisma: PrismaService) {}

  /** Starter questions built from what this workspace actually contains, so
   * the empty state suggests something that will return a real answer rather
   * than a generic prompt that lands on nothing. Deterministic on purpose:
   * it costs no model call and works before a key is configured. */
  async suggestions(workspaceId: string): Promise<string[]> {
    const context = await retrieveWorkspaceContext(this.prisma, workspaceId, "")
    const { competitors, totalChanges } = context

    if (!competitors.length) {
      return ["How does IntelFlock decide which pages to watch?"]
    }
    if (totalChanges === 0) {
      return [
        "What will you tell me once a competitor changes something?",
        `Which pages are you watching on ${competitors[0].name}?`,
      ]
    }

    const busiest = [...competitors].sort((a, b) => b.changeCount - a.changeCount)[0]
    const urgent = competitors.find((c) => c.urgentCount > 0)

    const ideas = [
      urgent
        ? `What did ${urgent.name} change that needs my attention?`
        : `Catch me up on ${busiest.name}`,
      "What should I act on first this week?",
      "Has anyone changed their pricing recently?",
      competitors.length > 1
        ? "Which competitor moved the most this month?"
        : `What has ${busiest.name} been shipping?`,
    ]

    return ideas.slice(0, 4)
  }

  /** Competitors to offer during onboarding, worked out from the business's
   * own website. Returns `configured: false` when no model is wired up, which
   * is how the wizard knows to send people straight to the manual form rather
   * than claim it found nothing. */
  async competitorSuggestions(workspaceId: string, input: CompetitorSuggestionsInput) {
    const [workspace, tracked] = await Promise.all([
      this.prisma.workspace.findUniqueOrThrow({
        where: { id: workspaceId },
        select: { name: true, productProfile: true },
      }),
      scopedDb(this.prisma, workspaceId).competitor.findMany({ select: { domain: true } }),
    ])

    const suggestions = await suggestCompetitors({
      businessName: input.businessName?.trim() || workspace.name,
      site: input.site,
      description: input.description?.trim() || workspace.productProfile,
      exclude: tracked.map((competitor) => competitor.domain),
    })

    return { suggestions, configured: isAiConfigured() }
  }

  async chat(workspaceId: string, messages: ChatMessage[]) {
    const workspace = await this.prisma.workspace.findUniqueOrThrow({
      where: { id: workspaceId },
      select: { name: true },
    })

    // Retrieval keys off the newest user turn, which is what the answer has
    // to address; earlier turns stay in the message history for continuity.
    const question = [...messages].reverse().find((m) => m.role === "user")?.content ?? ""
    const context = await retrieveWorkspaceContext(this.prisma, workspaceId, question)

    const sources: ChatSource[] = context.changes.map((change, index) => ({
      marker: index + 1,
      changeId: change.id,
      competitorId: change.competitorId,
      competitorName: change.competitorName,
      summary: change.summary,
      priority: change.priority,
      createdAt: change.createdAt,
    }))

    if (!isAiConfigured()) {
      return { reply: PLACEHOLDER_REPLY, configured: false, sources: [] as ChatSource[] }
    }

    const systemPrompt = buildPrompt(workspace.name, context)
    const reply = await askClaude([{ role: "system", content: systemPrompt }, ...messages])

    // Only hand back the sources the answer actually cited, so the UI never
    // shows a reference the reader cannot find in the text.
    const cited = new Set(
      [...reply.matchAll(/\[(\d{1,2})\]/g)].map((match) => Number(match[1]))
    )

    return {
      reply,
      configured: true,
      sources: sources.filter((source) => cited.has(source.marker)),
    }
  }
}
