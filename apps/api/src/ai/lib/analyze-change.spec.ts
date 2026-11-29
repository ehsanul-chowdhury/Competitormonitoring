import { beforeEach, describe, expect, it, vi } from "vitest"

const askClaude = vi.fn()
const isAiConfigured = vi.fn(() => true)

vi.mock("./anthropic.js", () => ({
  askClaude: (...args: unknown[]) => askClaude(...args),
  isAiConfigured: () => isAiConfigured(),
  MODEL: "claude-opus-5",
}))

const { analyzeChange, analysisCacheKey, extractJson } = await import("./analyze-change.js")

const INPUT = {
  competitorName: "Lemlist",
  pageUrl: "https://lemlist.com/pricing",
  pageLabel: "Pricing",
  category: "pricing" as const,
  diffExcerpt: "- Starter $59/seat/mo\n+ Starter $39/seat/mo",
  productProfile: "We sell cold email software at $49/seat/mo.",
}

/** The full shape the prompt asks for, so each test can vary one part. */
function reply(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    summary: "Starter dropped from $59 to $39 per seat",
    why_it_matters: "Undercuts our entry tier by $10.",
    impact: "critical",
    recommended_actions: ["Model the margin impact of matching."],
    ...overrides,
  })
}

describe("analyzeChange", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isAiConfigured.mockReturnValue(true)
  })

  it("pulls out the price move as structured fields, not just prose", async () => {
    askClaude.mockResolvedValue(
      reply({
        pricing: [
          {
            plan: "Starter",
            previous: "$59/seat/mo",
            current: "$39/seat/mo",
            direction: "decrease",
          },
        ],
      })
    )

    const result = await analyzeChange(INPUT)

    expect(result.facts.pricing).toEqual([
      { plan: "Starter", previous: "$59/seat/mo", current: "$39/seat/mo", direction: "decrease" },
    ])
    expect(result.priority).toBe("critical")
    expect(result.modelUsed).toBe("claude-opus-5")
  })

  it("pulls out features and offers", async () => {
    askClaude.mockResolvedValue(
      reply({
        features: [
          { name: "AI inbox", action: "added" },
          { name: "CSV export", action: "removed" },
        ],
        offers: [{ headline: "25% off annual billing", detail: "New customers only" }],
      })
    )

    const result = await analyzeChange(INPUT)

    expect(result.facts.features).toEqual([
      { name: "AI inbox", action: "added" },
      { name: "CSV export", action: "removed" },
    ])
    expect(result.facts.offers).toEqual([
      { headline: "25% off annual billing", detail: "New customers only" },
    ])
  })

  // A blog post or a copy tweak legitimately contains none of the three, and
  // that must not read as a failed analysis.
  it("treats absent fact arrays as empty rather than failing the parse", async () => {
    askClaude.mockResolvedValue(reply())

    const result = await analyzeChange(INPUT)

    expect(result.facts).toEqual({ pricing: [], features: [], offers: [] })
    expect(result.summary).toBe("Starter dropped from $59 to $39 per seat")
  })

  it("fills a missing price side for a plan that was added or withdrawn", async () => {
    askClaude.mockResolvedValue(
      reply({
        pricing: [{ plan: "Free", current: "$0", direction: "new" }],
      })
    )

    const result = await analyzeChange(INPUT)

    expect(result.facts.pricing[0]).toEqual({
      plan: "Free",
      previous: null,
      current: "$0",
      direction: "new",
    })
  })

  it("falls back to the honest stub when the model returns a bad shape", async () => {
    askClaude.mockResolvedValue(JSON.stringify({ summary: "", impact: "catastrophic" }))

    const result = await analyzeChange(INPUT)

    expect(result.modelUsed).toBe("deterministic")
    expect(result.facts).toEqual({ pricing: [], features: [], offers: [] })
  })

  it("falls back when the call itself throws", async () => {
    askClaude.mockRejectedValue(new Error("upstream down"))

    const result = await analyzeChange(INPUT)

    expect(result.modelUsed).toBe("deterministic")
  })

  it("does not call the model at all when no key is configured", async () => {
    isAiConfigured.mockReturnValue(false)

    const result = await analyzeChange(INPUT)

    expect(askClaude).not.toHaveBeenCalled()
    expect(result.modelUsed).toBe("deterministic")
  })

  it("reads JSON the model wrapped in a fence", async () => {
    askClaude.mockResolvedValue("Here you go:\n```json\n" + reply() + "\n```")

    const result = await analyzeChange(INPUT)

    expect(result.modelUsed).toBe("claude-opus-5")
  })
})

describe("analysisCacheKey", () => {
  it("matches for the same diff so the answer can be reused", () => {
    expect(analysisCacheKey(INPUT)).toEqual(analysisCacheKey({ ...INPUT }))
  })

  it("differs when the diff differs", () => {
    expect(analysisCacheKey(INPUT)).not.toEqual(
      analysisCacheKey({ ...INPUT, diffExcerpt: "- Pro $99\n+ Pro $89" })
    )
  })

  // The same diff read against a different product gets a different
  // "why it matters", so it must not reuse the first workspace's answer.
  it("differs when the reader's own product differs", () => {
    expect(analysisCacheKey(INPUT)).not.toEqual(
      analysisCacheKey({ ...INPUT, productProfile: "We sell CRM software." })
    )
  })

  it("ignores the page label, which does not change the analysis", () => {
    expect(analysisCacheKey(INPUT)).toEqual(
      analysisCacheKey({ ...INPUT, pageLabel: "Plans and pricing" })
    )
  })
})

describe("extractJson", () => {
  it("rejects a reply with no object in it", () => {
    expect(() => extractJson("I could not analyse that.")).toThrow()
  })
})

const { analysisFromStoredRow } = await import("./analyze-change.js")

describe("analysisFromStoredRow", () => {
  const ROW = {
    summary: "Starter dropped from $59 to $39 per seat",
    whyItMatters: "Undercuts our entry tier.",
    priority: "critical" as const,
    recommendedActions: ["Model the margin impact."],
    recommendedAction: "Model the margin impact.",
    extractedFacts: {
      pricing: [
        { plan: "Starter", previous: "$59/seat/mo", current: "$39/seat/mo", direction: "decrease" },
      ],
      features: [],
      offers: [],
    },
    aiModelUsed: "claude-opus-5",
  }

  it("rebuilds the analysis including the extracted facts", () => {
    expect(analysisFromStoredRow(ROW)).toEqual({
      summary: ROW.summary,
      whyItMatters: ROW.whyItMatters,
      priority: "critical",
      recommendedActions: ["Model the margin impact."],
      facts: ROW.extractedFacts,
      modelUsed: "claude-opus-5",
    })
  })

  // Rows written before the extraction column exists are still valid cache
  // entries; they just carry no facts.
  it("treats a row with no extraction as having no facts", () => {
    const result = analysisFromStoredRow({ ...ROW, extractedFacts: null })
    expect(result.facts).toEqual({ pricing: [], features: [], offers: [] })
  })

  it("falls back to the single action column on older rows", () => {
    const result = analysisFromStoredRow({ ...ROW, recommendedActions: [] })
    expect(result.recommendedActions).toEqual(["Model the margin impact."])
  })

  it("reports an unattributed row as unanalysed rather than inventing a model", () => {
    const result = analysisFromStoredRow({ ...ROW, aiModelUsed: null })
    expect(result.modelUsed).toBe("deterministic")
  })
})
