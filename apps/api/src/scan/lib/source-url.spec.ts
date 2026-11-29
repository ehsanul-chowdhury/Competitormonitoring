import { describe, expect, it } from "vitest"

import { extractLinks, findSourceUrl } from "./extract.js"

const INDEX = "https://acme.com/blog"

function blogIndex(posts: string[]) {
  return `<!doctype html><html><body>
    <nav><a href="/pricing">Pricing and plans overview</a></nav>
    <h1>Blog</h1>
    <ul>${posts
      .map(
        (title) =>
          `<li><a href="/blog/${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}">${title}</a> <a href="/blog/x">Read more</a></li>`
      )
      .join("")}</ul>
    <footer><a href="/about">About our company and team</a></footer>
  </body></html>`
}

describe("extractLinks", () => {
  it("skips navigation and footer links the way extractText does", () => {
    const texts = extractLinks(blogIndex(["Cold email deliverability in 2026"])).map((l) => l.text)
    expect(texts).toContain("Cold email deliverability in 2026")
    expect(texts).not.toContain("Pricing and plans overview")
    expect(texts).not.toContain("About our company and team")
  })
})

describe("findSourceUrl", () => {
  const html = blogIndex(["Cold email deliverability in 2026", "How we think about pricing"])

  it("points at the post an index gained, not the index", () => {
    const added = "Latest posts Cold email deliverability in 2026"
    expect(findSourceUrl(html, added, INDEX)).toBe(
      "https://acme.com/blog/cold-email-deliverability-in-2026"
    )
  })

  it("picks the most specific match when several anchors match", () => {
    const added = "Cold email deliverability in 2026 How we think about pricing"
    // Both titles appear; the longer anchor is the more specific entry.
    expect(findSourceUrl(html, added, INDEX)).toBe(
      "https://acme.com/blog/cold-email-deliverability-in-2026"
    )
  })

  // A pricing table or hero rewrite genuinely lives on the tracked page, and
  // inventing a deep link for it would send the reader somewhere wrong.
  it("returns null when the added copy matches no link", () => {
    expect(findSourceUrl(html, "Starter $59 per seat becomes $39", INDEX)).toBeNull()
  })

  it("ignores furniture anchors like 'Read more'", () => {
    expect(findSourceUrl(html, "Read more", INDEX)).toBeNull()
  })

  it("never points off to another site", () => {
    const offsite = `<body><a href="https://techcrunch.com/x">Acme raises a Series B round</a></body>`
    expect(findSourceUrl(offsite, "Acme raises a Series B round", INDEX)).toBeNull()
  })

  it("rejects non-http schemes", () => {
    const mailto = `<body><a href="mailto:sales@acme.com">Talk to our sales team today</a></body>`
    expect(findSourceUrl(mailto, "Talk to our sales team today", INDEX)).toBeNull()
  })

  it("returns null when the match resolves back to the tracked page itself", () => {
    const self = `<body><a href="/blog">The blog index page itself</a></body>`
    expect(findSourceUrl(self, "The blog index page itself", INDEX)).toBeNull()
  })

  it("resolves a relative href against the tracked page", () => {
    const rel = `<body><a href="post-one">A post with a relative href</a></body>`
    expect(findSourceUrl(rel, "A post with a relative href", "https://acme.com/blog/")).toBe(
      "https://acme.com/blog/post-one"
    )
  })

  it("returns null for empty added text", () => {
    expect(findSourceUrl(html, "   ", INDEX)).toBeNull()
  })
})
