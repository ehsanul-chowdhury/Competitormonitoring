import { beforeEach, describe, expect, it, vi } from "vitest"

const askClaude = vi.fn()
const isAiConfigured = vi.fn(() => true)

vi.mock("./anthropic.js", () => ({
  askClaude: (...args: unknown[]) => askClaude(...args),
  isAiConfigured: () => isAiConfigured(),
  MODEL: "claude-opus-5",
}))

const { analyzeChange } = await import("./analyze-change.js")
const { buildMeaningfulDiff, diffWords, extractText } = await import(
  "../../scan/lib/extract.js"
)

/** The real page a scan would fetch, not a hand-written diff. Everything
 * except the Starter price is identical between the two revisions, which is
 * what the diff has to prove it can isolate. */
function pricingPage(starterPrice: string, extra = "") {
  return `<!doctype html><html><head><title>Pricing</title>
    <script>window.analytics=1</script><style>.a{color:red}</style></head>
    <body><nav>Home Product Pricing</nav>
    <h1>Simple, transparent pricing</h1>
    <div class="tier"><h2>Starter</h2><p>${starterPrice} per seat / month</p>
      <ul><li>500 contacts</li><li>Email sequences</li></ul></div>
    <div class="tier"><h2>Pro</h2><p>$99 per seat / month</p>
      <ul><li>Unlimited contacts</li><li>A/B testing</li></ul></div>
    ${extra}
    <footer>&copy; 2026 Acme</footer></body></html>`
}

/** Runs the chain a scan runs: extract both revisions, diff them, and hand
 * whatever survives to analysis. */
async function runPipeline(beforeHtml: string, afterHtml: string) {
  const before = extractText(beforeHtml)
  const after = extractText(afterHtml)
  const meaningful = buildMeaningfulDiff(diffWords(before, after))

  if (!meaningful) return { meaningful: null, analysis: null }

  const analysis = await analyzeChange({
    competitorName: "Acme",
    pageUrl: "https://acme.com/pricing",
    pageLabel: "Pricing",
    category: "pricing",
    diffExcerpt: meaningful.excerpt,
    productProfile: "We sell cold email software at $49/seat/mo.",
  })

  return { meaningful, analysis }
}

describe("scan to analysis pipeline", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isAiConfigured.mockReturnValue(true)
    askClaude.mockResolvedValue(
      JSON.stringify({
        summary: "Starter dropped from $59 to $39 per seat",
        why_it_matters: "Undercuts our entry tier by $10.",
        impact: "critical",
        recommended_actions: ["Model the margin impact of matching."],
        pricing: [
          {
            plan: "Starter",
            previous: "$59 per seat / month",
            current: "$39 per seat / month",
            direction: "decrease",
          },
        ],
      })
    )
  })

  it("isolates the price change and sends only that to analysis", async () => {
    const { meaningful } = await runPipeline(pricingPage("$59"), pricingPage("$39"))

    expect(meaningful).not.toBeNull()
    expect(meaningful!.excerpt).toContain("59")
    expect(meaningful!.excerpt).toContain("39")
    // The untouched tier must not be dragged in as if it had changed.
    expect(meaningful!.excerpt).not.toContain("Unlimited contacts")
    expect(meaningful!.before).toContain("59")
    expect(meaningful!.after).toContain("39")
  })

  it("hands the model the real diff, not the page", async () => {
    await runPipeline(pricingPage("$59"), pricingPage("$39"))

    const prompt = String(askClaude.mock.calls[0][0][1].content)
    expect(prompt).toContain("59")
    expect(prompt).toContain("39")
    expect(prompt).toContain("Acme")
    // The whole page would blow the prompt out; only the diff belongs in it.
    expect(prompt).not.toContain("Simple, transparent pricing")
  })

  it("returns the price move as a structured fact", async () => {
    const { analysis } = await runPipeline(pricingPage("$59"), pricingPage("$39"))

    expect(analysis!.facts.pricing).toEqual([
      {
        plan: "Starter",
        previous: "$59 per seat / month",
        current: "$39 per seat / month",
        direction: "decrease",
      },
    ])
    expect(analysis!.priority).toBe("critical")
  })

  // A scan that fires on every script or style change would bury the feed,
  // which is the failure mode the noise filter exists to prevent.
  it("raises nothing at all when only scripts and styles moved", async () => {
    const before = pricingPage("$59").replace("window.analytics=1", "window.analytics=1;var x=2")
    const { meaningful, analysis } = await runPipeline(before, pricingPage("$59"))

    expect(meaningful).toBeNull()
    expect(analysis).toBeNull()
    expect(askClaude).not.toHaveBeenCalled()
  })

  it("raises nothing when the page is byte-identical", async () => {
    const { meaningful } = await runPipeline(pricingPage("$59"), pricingPage("$59"))
    expect(meaningful).toBeNull()
  })

  it("catches an added plan as well as an edited one", async () => {
    const after = pricingPage(
      "$59",
      `<div class="tier"><h2>Free</h2><p>$0 per seat / month</p></div>`
    )
    const { meaningful } = await runPipeline(pricingPage("$59"), after)

    expect(meaningful).not.toBeNull()
    expect(meaningful!.after).toContain("Free")
  })
})
