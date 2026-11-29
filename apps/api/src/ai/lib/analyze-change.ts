import { createHash } from "node:crypto"
import { z } from "zod"

import { PAGE_CATEGORY_LABELS, type PageCategory } from "../../common/page-categories.js"
import type { ChangePriority } from "../../../generated/prisma/index.js"
import { askClaude, isAiConfigured, MODEL } from "./anthropic.js"

export type ChangeAnalysisInput = {
  competitorName: string
  pageUrl: string
  pageLabel: string | null
  category: PageCategory
  diffExcerpt: string
  /** What the reader's own team sells, so impact is expressed relative to them. */
  productProfile: string | null
}

/** The three things this product exists to catch. Prose alone buries them:
 * "Starter dropped from $59 to $39" reads the same as any other sentence in a
 * feed, and nothing downstream can filter, chart or alert on it. Pulling them
 * out as fields is what lets a price move be rendered as a price move. */
export type ExtractedFacts = {
  pricing: {
    plan: string
    previous: string | null
    current: string | null
    direction: "increase" | "decrease" | "new" | "removed" | "changed"
  }[]
  features: { name: string; action: "added" | "removed" | "changed" }[]
  offers: { headline: string; detail: string | null }[]
}

export type ChangeAnalysis = {
  summary: string
  whyItMatters: string
  priority: ChangePriority
  recommendedActions: string[]
  facts: ExtractedFacts
  /** Which model produced this, or "deterministic" when analysis is unavailable. */
  modelUsed: string
}

export const EMPTY_FACTS: ExtractedFacts = { pricing: [], features: [], offers: [] }

/** The model is asked for exactly this shape. Malformed output is rejected
 * rather than partially trusted, since a half-parsed analysis looks
 * authoritative while the fallback is honest about being unanalysed. */
export const responseSchema = z.object({
  summary: z.string().trim().min(1).max(200),
  why_it_matters: z.string().trim().min(1).max(600),
  impact: z.enum(["low", "medium", "high", "critical"]),
  recommended_actions: z.array(z.string().trim().min(1).max(200)).min(1).max(5),
  // Absent means "this diff contained none", which is the common case for a
  // blog post or a copy tweak — so these default rather than failing the parse.
  pricing: z
    .array(
      z.object({
        plan: z.string().trim().min(1).max(60),
        previous: z.string().trim().max(40).nullable().default(null),
        current: z.string().trim().max(40).nullable().default(null),
        direction: z
          .enum(["increase", "decrease", "new", "removed", "changed"])
          .default("changed"),
      })
    )
    .max(8)
    .default([]),
  features: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        action: z.enum(["added", "removed", "changed"]).default("added"),
      })
    )
    .max(10)
    .default([]),
  offers: z
    .array(
      z.object({
        headline: z.string().trim().min(1).max(100),
        detail: z.string().trim().max(200).nullable().default(null),
      })
    )
    .max(5)
    .default([]),
})

const SYSTEM_PROMPT = `You are a competitive intelligence analyst for a B2B SaaS team.
You are given a diff of a competitor's public web page. Your job is to find what the
reader's team actually needs to know: changes to PRICING, to FEATURES, and to OFFERS.

Extract first, then explain.

"pricing" — one entry per plan whose price or packaging moved.
- "plan" is the plan's own name as written ("Starter", "Pro", "Enterprise").
- "previous" and "current" are the prices exactly as shown, including currency and
  period ("$59/seat/mo"). Use null for one side when a plan is new or withdrawn.
- "direction": decrease, increase, new, removed, or changed when only packaging moved.

"features" — capabilities added, removed, or materially changed. Use the competitor's
own name for the feature. Do not list marketing adjectives as features.

"offers" — trials, discounts, promotions, bundles, free tiers. "headline" is the offer
itself ("25% off annual billing"); "detail" carries conditions or an expiry if stated.

Leave an array empty when the diff genuinely contains nothing of that kind. Never
invent a number, a plan name, or an expiry that is not in the diff.

Then:
- "summary" states concretely what changed, leading with the price or feature when
  there is one. Never write "the page changed".
- "why_it_matters" explains the commercial consequence for the reader's company. If you
  are told what the reader sells, compare against it explicitly.
- "impact" is your honest severity rating. Most changes are low or medium. Reserve
  "critical" for pricing shifts, positioning pivots, or launches that directly threaten
  the reader's core offering.
- "recommended_actions" are 2-4 concrete next steps someone can do this week. No filler
  like "keep monitoring" unless genuinely the right call. Avoid recommending a knee-jerk
  price cut.
- If the diff is trivial (typos, dates, cosmetic copy), say so plainly and rate it "low".

Respond with ONLY a JSON object, no markdown fences:
{"summary":"...","why_it_matters":"...","impact":"low|medium|high|critical",
"recommended_actions":["..."],"pricing":[{"plan":"...","previous":"...","current":"...",
"direction":"decrease"}],"features":[{"name":"...","action":"added"}],
"offers":[{"headline":"...","detail":null}]}`

function buildUserPrompt(input: ChangeAnalysisInput) {
  const parts = [
    `Competitor: ${input.competitorName}`,
    `Page: ${input.pageLabel || input.pageUrl}`,
    `Page type: ${PAGE_CATEGORY_LABELS[input.category]}`,
  ]

  if (input.productProfile?.trim()) {
    parts.push(`\nThe reader's own product (compare against this):\n${input.productProfile.trim()}`)
  } else {
    parts.push(
      `\nThe reader has not described their own product, so keep "why_it_matters" about the competitor's likely intent rather than inventing a comparison.`
    )
  }

  parts.push(`\nDiff of what changed on the page:\n${input.diffExcerpt}`)
  return parts.join("\n")
}

/** Two scans of the same page often produce a diff that has been analysed
 * before — a banner that flaps between two states, a page restored after an
 * outage, the same promo rolled across several tracked pages. The analysis
 * depends only on these inputs, so the same inputs can reuse the answer
 * instead of spending another model call on it. */
export function analysisCacheKey(input: ChangeAnalysisInput): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        MODEL,
        input.competitorName,
        input.category,
        input.productProfile ?? "",
        input.diffExcerpt,
      ])
    )
    .digest("hex")
}

/** Models sometimes wrap JSON in prose or fences despite instructions. */
export function extractJson(reply: string): unknown {
  const fenced = reply.match(/```(?:json)?\s*([\s\S]*?)```/)
  const candidate = (fenced ? fenced[1] : reply).trim()
  const start = candidate.indexOf("{")
  const end = candidate.lastIndexOf("}")
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON object found in model reply")
  }
  return JSON.parse(candidate.slice(start, end + 1))
}

/** Used when no model is configured or a call fails. States plainly that the
 * change is unanalysed rather than guessing at impact. */
export function deterministicAnalysis(): ChangeAnalysis {
  return {
    summary: "The page content changed.",
    whyItMatters:
      "Automated analysis isn't enabled yet. Review the diff below to see what changed.",
    priority: "medium",
    recommendedActions: ["Review the highlighted diff."],
    facts: EMPTY_FACTS,
    modelUsed: "deterministic",
  }
}

export function isChangeAnalysisEnabled() {
  return isAiConfigured()
}

/**
 * Turns a raw page diff into the pricing, feature and offer changes it
 * contains, plus "what changed / why it matters / what to do".
 * Never throws: analysis failing must not lose the change event itself, so any
 * error degrades to the deterministic description.
 */
export async function analyzeChange(
  input: ChangeAnalysisInput
): Promise<ChangeAnalysis> {
  if (!isAiConfigured()) return deterministicAnalysis()

  try {
    const reply = await askClaude([
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: buildUserPrompt(input) },
    ])

    const parsed = responseSchema.parse(extractJson(reply))

    return {
      summary: parsed.summary,
      whyItMatters: parsed.why_it_matters,
      priority: parsed.impact,
      recommendedActions: parsed.recommended_actions,
      facts: {
        pricing: parsed.pricing,
        features: parsed.features,
        offers: parsed.offers,
      },
      modelUsed: MODEL,
    }
  } catch (error) {
    console.error("[analyze-change] falling back to deterministic:", error)
    return deterministicAnalysis()
  }
}

/** Rebuilds an analysis from a change event already stored for this
 * workspace, so a diff that has been analysed before is answered from a row
 * rather than another model call. Tolerates the older rows it may land on:
 * ones written before the multi-action column, and ones with no extraction. */
export function analysisFromStoredRow(row: {
  summary: string
  whyItMatters: string
  priority: ChangePriority
  recommendedActions: string[]
  recommendedAction: string
  extractedFacts: unknown
  aiModelUsed: string | null
}): ChangeAnalysis {
  return {
    summary: row.summary,
    whyItMatters: row.whyItMatters,
    priority: row.priority,
    recommendedActions: row.recommendedActions.length
      ? row.recommendedActions
      : [row.recommendedAction].filter(Boolean),
    facts: (row.extractedFacts as ExtractedFacts | null) ?? EMPTY_FACTS,
    modelUsed: row.aiModelUsed ?? "deterministic",
  }
}
