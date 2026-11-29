import { z } from "zod"

import { domainFromInput } from "../../competitors/competitors.validation.js"
import { extractText } from "../../scan/lib/extract.js"
import { safeFetch } from "../../scan/lib/url-safety.js"
import { extractJson } from "./analyze-change.js"
import { askClaude, isAiConfigured } from "./anthropic.js"

export type CompetitorSuggestion = {
  name: string
  domain: string
  description: string
}

export type SuggestCompetitorsInput = {
  businessName: string
  site: string
  description?: string | null
  /** Domains already tracked in the workspace, so a second pass through
   * onboarding doesn't offer what is on the list already. */
  exclude?: string[]
}

/** Five fills the card grid without turning the step into a shopping list.
 * Onboarding only needs one pick to get moving. */
const MAX_SUGGESTIONS = 5

/** Enough homepage copy to tell a dev-tools company from a bakery. Past this
 * it is mostly nav, footer, and cookie banner. */
const HOMEPAGE_EXCERPT_CHARS = 1500

const DOMAIN_PATTERN = /^[a-z0-9.-]+\.[a-z]{2,}$/

const responseSchema = z.object({
  competitors: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        domain: z.string().trim().min(3).max(253),
        description: z.string().trim().max(200).catch(""),
      })
    )
    .max(20),
})

const SYSTEM_PROMPT = `You name the companies a business competes with, for a tool that monitors competitors' public web pages.

Rules:
- Only real companies with a live public website. If you are not certain a company exists under that domain, leave it out.
- "domain" is the company's own primary domain: no scheme, no path, no "www.".
- Pick direct competitors: same buyer, same job to be done. Prefer companies of comparable size and market to the biggest name in the category.
- Never return the business itself, or another domain it owns.
- "description" is one sentence under 100 characters saying what they sell and how they differ.
- Return at most ${MAX_SUGGESTIONS}. Fewer good matches beats padding with weak ones, and an empty list is the right answer when you cannot name any.

Respond with ONLY a JSON object, no markdown fences:
{"competitors":[{"name":"...","domain":"...","description":"..."}]}`

function normalizeDomain(input: string) {
  return domainFromInput(input).replace(/^www\./, "")
}

/** Grounds the prompt in what the site actually says, which matters most for
 * the companies a model has never heard of. Best-effort: an unreachable or
 * JS-only homepage just means the model works from the name and description. */
async function fetchHomepageExcerpt(domain: string): Promise<string | null> {
  try {
    const { body } = await safeFetch(`https://${domain}`)
    const text = extractText(body).trim()
    return text ? text.slice(0, HOMEPAGE_EXCERPT_CHARS) : null
  } catch {
    return null
  }
}

function buildUserPrompt(input: SuggestCompetitorsInput, excerpt: string | null) {
  const parts = [`Business: ${input.businessName}`, `Website: ${input.site}`]

  if (input.description?.trim()) {
    parts.push(`\nWhat they say they do:\n${input.description.trim()}`)
  }
  if (excerpt) {
    parts.push(`\nText from their homepage:\n${excerpt}`)
  }
  if (!input.description?.trim() && !excerpt) {
    parts.push(
      `\nNothing else is known about them. If the name and domain are not enough to place them in a market, return an empty list rather than guessing.`
    )
  }

  return parts.join("\n")
}

/**
 * Names a handful of competitors for a business, from its website and
 * whatever it told us about itself. Never throws and never invents a fallback
 * list: an empty result means "ask them to type one in", which the onboarding
 * wizard handles.
 */
export async function suggestCompetitors(
  input: SuggestCompetitorsInput
): Promise<CompetitorSuggestion[]> {
  if (!isAiConfigured()) {
    // Says so out loud: an empty list is indistinguishable from "found
    // nothing" at the call site, and the wizard silently shows the manual
    // form either way.
    console.warn("[suggest-competitors] ANTHROPIC_API_KEY is not set; no suggestions to offer.")
    return []
  }

  const ownDomain = normalizeDomain(input.site)
  if (!DOMAIN_PATTERN.test(ownDomain)) return []

  const seen = new Set([ownDomain, ...(input.exclude ?? []).map(normalizeDomain)])

  try {
    const excerpt = await fetchHomepageExcerpt(ownDomain)
    const reply = await askClaude([
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: buildUserPrompt(input, excerpt) },
    ])

    const { competitors } = responseSchema.parse(extractJson(reply))
    const suggestions: CompetitorSuggestion[] = []

    for (const row of competitors) {
      const domain = normalizeDomain(row.domain)
      if (!DOMAIN_PATTERN.test(domain) || seen.has(domain)) continue

      seen.add(domain)
      suggestions.push({ name: row.name, domain, description: row.description })
      if (suggestions.length === MAX_SUGGESTIONS) break
    }

    return suggestions
  } catch (error) {
    console.error("[suggest-competitors] no suggestions, falling back to manual entry:", error)
    return []
  }
}
