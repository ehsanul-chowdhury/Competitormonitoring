import { beforeEach, describe, expect, it, vi } from "vitest"

const safeFetch = vi.fn()
const isDisallowedByRobots = vi.fn<(url: string) => Promise<boolean>>(async () => false)
const readSnapshot = vi.fn<(path: string | null) => Promise<string | null>>()
const writeSnapshot = vi.fn<(path: string, text: string) => Promise<void>>(async () => {})
const askClaude = vi.fn()

vi.mock("./lib/url-safety.js", () => ({
  safeFetch: (url: string) => safeFetch(url),
  UnsafeUrlError: class extends Error {},
}))
vi.mock("./lib/robots.js", () => ({
  isDisallowedByRobots: (url: string) => isDisallowedByRobots(url),
}))
vi.mock("./lib/storage.js", () => ({
  buildStoragePath: (url: string) => `snapshots/${encodeURIComponent(url)}`,
  readSnapshot: (path: string | null) => readSnapshot(path),
  writeSnapshot: (path: string, text: string) => writeSnapshot(path, text),
}))
vi.mock("../ai/lib/anthropic.js", () => ({
  askClaude: (...args: unknown[]) => askClaude(...args),
  isAiConfigured: () => true,
  MODEL: "claude-opus-5",
}))

const { ScanService } = await import("./scan.service.js")

const PAGE_ID = "11111111-1111-1111-1111-111111111111"

/** Records what the service writes so each assertion reads the real row the
 * service built, not a restatement of it. */
function fakePrisma(page: Record<string, unknown>) {
  const changeEvents: Record<string, unknown>[] = []
  let snapshotSeq = 0
  let previousSnapshot: Record<string, unknown> | null = null

  return {
    changeEvents,
    setPreviousSnapshot(s: Record<string, unknown> | null) {
      previousSnapshot = s
    },
    trackedPage: {
      findUnique: async () => page,
      update: async () => page,
    },
    scan: {
      create: async () => ({ id: "scan-1" }),
      update: async () => ({}),
    },
    pageSnapshot: {
      findFirst: async () => previousSnapshot,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        snapshotSeq++
        const row = { ...data, id: `snap-${snapshotSeq}` }
        previousSnapshot = row
        return row
      },
    },
    changeEvent: {
      findFirst: async ({ where }: { where: Record<string, unknown> }) =>
        changeEvents.find((e) => e.analysisKey === where.analysisKey) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        changeEvents.push(data)
        return data
      },
    },
  }
}

const BLOG_BEFORE = `<html><body><nav><a href="/pricing">Pricing and plans</a></nav>
  <h1>Blog</h1><ul>
    <li><a href="/blog/how-to-warm-a-domain">How to warm a domain properly</a></li>
  </ul></body></html>`

const BLOG_AFTER = `<html><body><nav><a href="/pricing">Pricing and plans</a></nav>
  <h1>Blog</h1><ul>
    <li><a href="/blog/cold-email-deliverability-2026">Cold email deliverability in 2026</a></li>
    <li><a href="/blog/how-to-warm-a-domain">How to warm a domain properly</a></li>
  </ul></body></html>`

function basePage(overrides: Record<string, unknown> = {}) {
  return {
    id: PAGE_ID,
    workspaceId: "ws-1",
    competitorId: "comp-1",
    url: "https://acme.com/blog",
    label: "Blog",
    category: "blog",
    isActive: true,
    isRemoved: false,
    scanIntervalMinutes: 720,
    competitor: { name: "Acme" },
    workspace: { productProfile: "We sell cold email software." },
    ...overrides,
  }
}

function modelReply(extra: Record<string, unknown> = {}) {
  return JSON.stringify({
    summary: "Published a teardown of cold email deliverability in 2026",
    why_it_matters: "Targets the keyword cluster we rank for.",
    impact: "low",
    recommended_actions: ["Check ranking movement."],
    ...extra,
  })
}

describe("ScanService.runScanPage", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isDisallowedByRobots.mockResolvedValue(false)
    askClaude.mockResolvedValue(modelReply())
  })

  it("records the post an index gained, not the index itself", async () => {
    const page = basePage()
    const db = fakePrisma(page)
    db.setPreviousSnapshot({ id: "snap-0", storagePath: "p", contentHash: "old" })
    readSnapshot.mockResolvedValue(
      "Blog\nHow to warm a domain properly"
    )
    safeFetch.mockResolvedValue({ finalUrl: page.url, status: 200, body: BLOG_AFTER })

    const service = new ScanService(db as never)
    const result = await service.runScanPage(PAGE_ID, { trigger: "manual" })

    expect(result).toEqual({ status: "success", changeEventCreated: true })
    expect(db.changeEvents).toHaveLength(1)
    expect(db.changeEvents[0].sourceUrl).toBe(
      "https://acme.com/blog/cold-email-deliverability-2026"
    )
  })

  it("leaves sourceUrl null when the change is on the tracked page itself", async () => {
    const page = basePage({ url: "https://acme.com/pricing", category: "pricing", label: "Pricing" })
    const db = fakePrisma(page)
    db.setPreviousSnapshot({ id: "snap-0", storagePath: "p", contentHash: "old" })
    readSnapshot.mockResolvedValue("Starter $59 per seat / month")
    safeFetch.mockResolvedValue({
      finalUrl: page.url,
      status: 200,
      body: `<html><body><h1>Pricing</h1><p>Starter $39 per seat / month</p></body></html>`,
    })
    askClaude.mockResolvedValue(
      modelReply({
        summary: "Starter dropped to $39",
        pricing: [
          { plan: "Starter", previous: "$59", current: "$39", direction: "decrease" },
        ],
      })
    )

    const service = new ScanService(db as never)
    await service.runScanPage(PAGE_ID)

    expect(db.changeEvents[0].sourceUrl).toBeNull()
  })

  it("stores the extracted facts and an analysis key on the row", async () => {
    const page = basePage({ url: "https://acme.com/pricing", category: "pricing" })
    const db = fakePrisma(page)
    db.setPreviousSnapshot({ id: "snap-0", storagePath: "p", contentHash: "old" })
    readSnapshot.mockResolvedValue("Starter $59 per seat / month")
    safeFetch.mockResolvedValue({
      finalUrl: page.url,
      status: 200,
      body: `<html><body><p>Starter $39 per seat / month</p></body></html>`,
    })
    askClaude.mockResolvedValue(
      modelReply({
        pricing: [{ plan: "Starter", previous: "$59", current: "$39", direction: "decrease" }],
      })
    )

    const service = new ScanService(db as never)
    await service.runScanPage(PAGE_ID)

    const row = db.changeEvents[0] as Record<string, never>
    expect(row.extractedFacts).toEqual({
      pricing: [{ plan: "Starter", previous: "$59", current: "$39", direction: "decrease" }],
      features: [],
      offers: [],
    })
    expect(String(row.analysisKey)).toMatch(/^[0-9a-f]{64}$/)
    expect(row.aiCacheHit).toBe(false)
    expect(row.aiModelUsed).toBe("claude-opus-5")
  })

  // The whole point of the key: the same diff must not be paid for twice.
  it("reuses a stored analysis when the same diff recurs", async () => {
    const page = basePage()
    const db = fakePrisma(page)
    const service = new ScanService(db as never)

    db.setPreviousSnapshot({ id: "snap-0", storagePath: "p", contentHash: "old" })
    readSnapshot.mockResolvedValue("Blog\nHow to warm a domain properly")
    safeFetch.mockResolvedValue({ finalUrl: page.url, status: 200, body: BLOG_AFTER })
    await service.runScanPage(PAGE_ID)

    // The page flaps back and then forward again, producing the same diff.
    db.setPreviousSnapshot({ id: "snap-9", storagePath: "p", contentHash: "other" })
    readSnapshot.mockResolvedValue("Blog\nHow to warm a domain properly")
    safeFetch.mockResolvedValue({ finalUrl: page.url, status: 200, body: BLOG_AFTER })
    await service.runScanPage(PAGE_ID)

    expect(db.changeEvents).toHaveLength(2)
    expect(askClaude).toHaveBeenCalledTimes(1)
    expect(db.changeEvents[0].aiCacheHit).toBe(false)
    expect(db.changeEvents[1].aiCacheHit).toBe(true)
    expect(db.changeEvents[1].summary).toEqual(db.changeEvents[0].summary)
    expect(db.changeEvents[1].extractedFacts).toEqual(db.changeEvents[0].extractedFacts)
  })

  it("raises no change event when the page is unchanged", async () => {
    const page = basePage()
    const db = fakePrisma(page)
    db.setPreviousSnapshot({ id: "snap-0", storagePath: "p", contentHash: "old" })
    readSnapshot.mockResolvedValue("Blog\nHow to warm a domain properly")
    safeFetch.mockResolvedValue({ finalUrl: page.url, status: 200, body: BLOG_BEFORE })

    const service = new ScanService(db as never)
    await service.runScanPage(PAGE_ID)

    expect(db.changeEvents).toHaveLength(0)
    expect(askClaude).not.toHaveBeenCalled()
  })

  it("does not fetch a page robots.txt disallows", async () => {
    isDisallowedByRobots.mockResolvedValue(true)
    const db = fakePrisma(basePage())

    const service = new ScanService(db as never)
    const result = await service.runScanPage(PAGE_ID)

    expect(result).toEqual({ status: "skipped_robots" })
    expect(safeFetch).not.toHaveBeenCalled()
  })
})
