import { z } from "zod"

/** The pricing, feature and offer changes pulled out of a diff by analysis.
 * Stored as JSON, so what comes back from the database is unvalidated: rows
 * predate the column, and a model can always return a shape that drifted. The
 * card renders facts or it renders nothing, never a half-parsed one. */
const factsSchema = z.object({
  pricing: z
    .array(
      z.object({
        plan: z.string().trim().min(1),
        previous: z.string().trim().nullable().catch(null),
        current: z.string().trim().nullable().catch(null),
        direction: z
          .enum(["increase", "decrease", "new", "removed", "changed"])
          .catch("changed"),
      })
    )
    .catch([]),
  features: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        action: z.enum(["added", "removed", "changed"]).catch("changed"),
      })
    )
    .catch([]),
  offers: z
    .array(
      z.object({
        headline: z.string().trim().min(1),
        detail: z.string().trim().nullable().catch(null),
      })
    )
    .catch([]),
})

export type ExtractedFacts = z.infer<typeof factsSchema>

export type PricingFact = ExtractedFacts["pricing"][number]
export type FeatureFact = ExtractedFacts["features"][number]
export type OfferFact = ExtractedFacts["offers"][number]

export function hasAnyFact(facts: ExtractedFacts): boolean {
  return facts.pricing.length > 0 || facts.features.length > 0 || facts.offers.length > 0
}

/** Null when there is nothing worth showing, so a caller can skip the section
 * rather than render an empty heading. */
export function parseExtractedFacts(value: unknown): ExtractedFacts | null {
  if (value === null || value === undefined) return null

  const parsed = factsSchema.safeParse(value)
  if (!parsed.success) return null

  return hasAnyFact(parsed.data) ? parsed.data : null
}

/**
 * What kind of change this is, read from what was extracted rather than from
 * the page it was found on.
 *
 * The two answer different questions, and the page already appears in the
 * evidence row: "Enterprise tier now lists SSO as standard" is found on the
 * pricing page but is a feature change, and badging it Pricing contradicts
 * the facts printed directly beneath it.
 *
 * Null when nothing was extracted — an unanalysed row, or a copy rewrite that
 * moved no price, feature or offer. The caller falls back to the page there,
 * because that is genuinely all that is known.
 */
export function changeKind(value: unknown): "pricing" | "offer" | "feature" | null {
  const facts = parseExtractedFacts(value)
  if (!facts) return null

  // A price move outranks the rest: it is the most consequential thing a
  // competitor can do, and a change carrying one should say so even when it
  // moved a feature in the same breath.
  if (facts.pricing.length > 0) return "pricing"
  if (facts.offers.length > 0) return "offer"
  if (facts.features.length > 0) return "feature"
  return null
}

export const CHANGE_KIND_LABELS: Record<"pricing" | "offer" | "feature", string> = {
  pricing: "Pricing",
  offer: "Offer",
  feature: "Feature",
}
