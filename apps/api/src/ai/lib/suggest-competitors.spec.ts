import { beforeEach, describe, expect, it, vi } from "vitest"

const askClaude = vi.fn()
const isAiConfigured = vi.fn(() => true)
const safeFetch = vi.fn(async (url: string) => ({
  finalUrl: url,
  status: 200,
  body: "<html><body>Acme sells project tracking.</body></html>",
}))

vi.mock("./anthropic.js", () => ({
  askClaude: (...args: unknown[]) => askClaude(...args),
  isAiConfigured: () => isAiConfigured(),
}))

vi.mock("../../scan/lib/url-safety.js", () => ({
  safeFetch: (url: string) => safeFetch(url),
}))

const { suggestCompetitors } = await import("./suggest-competitors.js")

function reply(competitors: unknown[]) {
  return JSON.stringify({ competitors })
}

describe("suggestCompetitors", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isAiConfigured.mockReturnValue(true)
  })

  it("normalizes domains and drops the business itself, duplicates, and junk", async () => {
    askClaude.mockResolvedValue(
      reply([
        { name: "Acme", domain: "www.acme.com", description: "The business itself." },
        { name: "Beta", domain: "https://www.beta.com/pricing", description: "Rival." },
        { name: "Beta again", domain: "beta.com", description: "Same company." },
        { name: "Gamma", domain: "localhost", description: "Not a public site." },
        { name: "Delta", domain: "delta.io", description: "Rival." },
      ])
    )

    const suggestions = await suggestCompetitors({
      businessName: "Acme",
      site: "https://acme.com",
    })

    expect(suggestions).toEqual([
      { name: "Beta", domain: "beta.com", description: "Rival." },
      { name: "Delta", domain: "delta.io", description: "Rival." },
    ])
  })

  it("skips domains already tracked in the workspace", async () => {
    askClaude.mockResolvedValue(
      reply([
        { name: "Beta", domain: "beta.com", description: "Already watched." },
        { name: "Delta", domain: "delta.io", description: "New." },
      ])
    )

    const suggestions = await suggestCompetitors({
      businessName: "Acme",
      site: "acme.com",
      exclude: ["www.beta.com"],
    })

    expect(suggestions.map((s) => s.domain)).toEqual(["delta.io"])
  })

  it("returns at most five", async () => {
    askClaude.mockResolvedValue(
      reply(
        Array.from({ length: 8 }, (_, index) => ({
          name: `Rival ${index}`,
          domain: `rival${index}.com`,
          description: "Rival.",
        }))
      )
    )

    const suggestions = await suggestCompetitors({ businessName: "Acme", site: "acme.com" })

    expect(suggestions).toHaveLength(5)
  })

  it("falls back to an empty list when the model answers with prose", async () => {
    askClaude.mockResolvedValue("I'm not sure who they compete with.")

    await expect(
      suggestCompetitors({ businessName: "Acme", site: "acme.com" })
    ).resolves.toEqual([])
  })

  it("asks nothing when no model is configured", async () => {
    isAiConfigured.mockReturnValue(false)

    await expect(
      suggestCompetitors({ businessName: "Acme", site: "acme.com" })
    ).resolves.toEqual([])
    expect(askClaude).not.toHaveBeenCalled()
  })

  it("still answers when the homepage can't be fetched", async () => {
    safeFetch.mockRejectedValueOnce(new Error("unreachable"))
    askClaude.mockResolvedValue(
      reply([{ name: "Beta", domain: "beta.com", description: "Rival." }])
    )

    const suggestions = await suggestCompetitors({ businessName: "Acme", site: "acme.com" })

    expect(suggestions.map((s) => s.domain)).toEqual(["beta.com"])
  })
})
