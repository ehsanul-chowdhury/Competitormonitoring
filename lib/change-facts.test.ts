import { describe, expect, it } from "vitest"

import {
  changeKind,
  hasAnyFact,
  parseExtractedFacts,
  type ExtractedFacts,
} from "@/lib/change-facts"

const PRICE_CUT: ExtractedFacts = {
  pricing: [
    { plan: "Starter", previous: "$59/seat/mo", current: "$39/seat/mo", direction: "decrease" },
  ],
  features: [],
  offers: [],
}

describe("parseExtractedFacts", () => {
  it("parses a price move", () => {
    expect(parseExtractedFacts(PRICE_CUT)).toEqual(PRICE_CUT)
  })

  it("parses features and offers", () => {
    const facts = {
      pricing: [],
      features: [{ name: "AI inbox", action: "added" }],
      offers: [{ headline: "14-day free trial", detail: null }],
    }
    expect(parseExtractedFacts(facts)).toEqual(facts)
  })

  // Rows analysed before extraction existed, and changes that genuinely
  // contained none of the three, both have to render as no section at all.
  it("returns null for a row with nothing extracted", () => {
    expect(parseExtractedFacts(null)).toBeNull()
    expect(parseExtractedFacts(undefined)).toBeNull()
    expect(parseExtractedFacts({ pricing: [], features: [], offers: [] })).toBeNull()
  })

  it("returns null rather than a partial card when the shape is wrong", () => {
    expect(parseExtractedFacts("not an object")).toBeNull()
    expect(parseExtractedFacts(42)).toBeNull()
    expect(parseExtractedFacts({ pricing: "nope" })).toBeNull()
  })

  it("falls back to a neutral direction the UI can render", () => {
    const parsed = parseExtractedFacts({
      pricing: [{ plan: "Pro", previous: "$99", current: "$89", direction: "plummeted" }],
      features: [],
      offers: [],
    })
    expect(parsed?.pricing[0].direction).toBe("changed")
  })

  it("falls back to a neutral feature action", () => {
    const parsed = parseExtractedFacts({
      pricing: [],
      features: [{ name: "Webhooks", action: "sunset" }],
      offers: [],
    })
    expect(parsed?.features[0].action).toBe("changed")
  })

  it("keeps a one-sided price for a new or withdrawn plan", () => {
    const parsed = parseExtractedFacts({
      pricing: [{ plan: "Free", previous: null, current: "$0", direction: "new" }],
      features: [],
      offers: [],
    })
    expect(parsed?.pricing[0]).toEqual({
      plan: "Free",
      previous: null,
      current: "$0",
      direction: "new",
    })
  })

  it("drops a malformed list instead of rendering a blank row", () => {
    const parsed = parseExtractedFacts({
      pricing: [{ plan: "", previous: null, current: "$0", direction: "new" }],
      features: [{ name: "Webhooks", action: "added" }],
      offers: [],
    })
    expect(parsed?.pricing).toEqual([])
    expect(parsed?.features).toHaveLength(1)
  })
})

describe("hasAnyFact", () => {
  it("is false only when every list is empty", () => {
    expect(hasAnyFact({ pricing: [], features: [], offers: [] })).toBe(false)
    expect(hasAnyFact(PRICE_CUT)).toBe(true)
  })
})

describe("changeKind", () => {
  it("calls a price move pricing", () => {
    expect(changeKind(PRICE_CUT)).toBe("pricing")
  })

  // The case that started this: found on the pricing page, but what actually
  // moved was a capability, and the card prints features underneath.
  it("calls a capability change a feature even when it came from a pricing page", () => {
    expect(
      changeKind({
        pricing: [],
        features: [{ name: "SSO", action: "added" }],
        offers: [],
      })
    ).toBe("feature")
  })

  it("calls a discount an offer", () => {
    expect(
      changeKind({
        pricing: [],
        features: [],
        offers: [{ headline: "25% off annual billing", detail: null }],
      })
    ).toBe("offer")
  })

  // A price move is the most consequential thing in the set, so it wins even
  // when the same change shifted a feature too.
  it("prefers pricing when a change carries more than one kind", () => {
    expect(
      changeKind({
        pricing: [{ plan: "Pro", previous: "$99", current: "$79", direction: "decrease" }],
        features: [{ name: "SSO", action: "added" }],
        offers: [{ headline: "Launch discount", detail: null }],
      })
    ).toBe("pricing")
  })

  // Null means the caller falls back to the page, which is all that is known
  // about a copy rewrite or a row no model has analysed.
  it("returns null when nothing was extracted", () => {
    expect(changeKind(null)).toBeNull()
    expect(changeKind({ pricing: [], features: [], offers: [] })).toBeNull()
    expect(changeKind("not an object")).toBeNull()
  })
})
