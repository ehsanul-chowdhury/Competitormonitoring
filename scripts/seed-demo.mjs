/**
 * Seeds a workspace with a representative set of competitors, tracked pages
 * and analysed changes, so a fresh deployment has something to show before
 * any real scan has run.
 *
 *   pnpm db:seed:demo                  # newest workspace
 *   DEMO_WORKSPACE_ID=<uuid> pnpm db:seed:demo
 *
 * Re-running replaces the demo rows it previously wrote and leaves real scan
 * history alone, so it is safe to run more than once.
 */
import { randomUUID } from "node:crypto"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@prisma/client"

const DEMO_MODEL = "demo:seed"
const DAYS = 10

const CHANGES = {
  pricing: [
    { once: true, p: "critical", s: "Starter plan dropped from $59 to $39 per seat",
      w: "Undercuts our entry tier by $11 and lands in the price band our smallest deals close in.",
      a: ["Model the margin impact of matching at $45.", "Brief sales on the new objection before Monday.", "Check whether the drop is promotional or permanent."],
      f: { pricing: [{ plan: "Starter", previous: "$59/seat/mo", current: "$39/seat/mo", direction: "decrease" }], features: [], offers: [] },
      b: "Starter $59 per seat / month 500 contacts Email sequences",
      c: "Starter $39 per seat / month 500 contacts Email sequences" },
    { p: "high", s: "Annual billing discount raised from 15% to 25%",
      w: "A steeper annual incentive pulls buyers toward longer lock-in, shortening our window to win them back.",
      a: ["Compare against our own annual incentive.", "Flag to finance for the renewal cohort."],
      f: { pricing: [], features: [], offers: [{ headline: "25% off annual billing", detail: "Raised from 15%" }] },
      b: "Save 15% when you pay annually", c: "Save 25% when you pay annually" },
    { p: "high", s: "Email verification credits now metered separately",
      w: "What was bundled is now a line item, so headline pricing looks lower than effective cost.",
      a: ["Build a true-cost comparison for the sales deck."],
      f: { pricing: [{ plan: "Email verification credits", previous: "bundled", current: "metered add-on", direction: "changed" }], features: [], offers: [] },
      b: "All plans include unlimited email verification", c: "Email verification billed at $0.008 per credit" },
    { p: "medium", s: "Added a free tier capped at 250 contacts",
      w: "Lowers the barrier for the self-serve segment we convert from trials.",
      a: ["Review our trial-to-paid funnel for overlap."],
      f: { pricing: [{ plan: "Free", previous: null, current: "$0", direction: "new" }], features: [], offers: [{ headline: "Free tier up to 250 contacts", detail: null }] },
      b: "Starter $39 per seat / month", c: "Free $0 up to 250 contacts Starter $39 per seat / month" },
    { p: "medium", s: "Enterprise tier now lists SSO and audit logs as standard",
      w: "Removes two features we use to justify our enterprise premium.",
      a: ["Confirm our enterprise differentiators still hold."],
      f: { pricing: [], features: [{ name: "SSO", action: "added" }, { name: "Audit logs", action: "added" }], offers: [] },
      b: "Enterprise Custom pricing Dedicated support", c: "Enterprise Custom pricing Dedicated support SSO Audit logs" },
  ],
  product: [
    { once: true, p: "high", s: "Launched an AI inbox that drafts replies from thread context",
      w: "Directly overlaps the assistant feature on our Q1 roadmap.",
      a: ["Pull the feature into roadmap review.", "Capture screenshots for the competitive deck."],
      f: { pricing: [], features: [{ name: "AI inbox", action: "added" }], offers: [] },
      b: "Unified inbox Reply from one place", c: "AI inbox Drafts replies from thread context Reply from one place" },
    { p: "high", s: "Added multi-channel sequences covering LinkedIn and SMS",
      w: "Moves them from email-only into the multi-channel story we lead with.",
      a: ["Reassess our multi-channel positioning."],
      f: { pricing: [], features: [{ name: "LinkedIn sequences", action: "added" }, { name: "SMS sequences", action: "added" }], offers: [] },
      b: "Email sequences Automated follow-ups", c: "Email, LinkedIn and SMS sequences Automated follow-ups" },
    { p: "medium", s: "Deliverability dashboard now shows per-domain reputation",
      w: "Deliverability reporting is a recurring ask in our churn interviews.",
      a: ["Check demand in the feature request backlog."],
      f: { pricing: [], features: [{ name: "Per-domain reputation", action: "added" }], offers: [] },
      b: "Deliverability dashboard Inbox placement rate", c: "Deliverability dashboard Inbox placement rate Per-domain reputation score" },
    { p: "medium", s: "Sequence builder rebuilt around a visual branching editor",
      w: "Reduces the setup friction our onboarding currently wins on.",
      a: ["Time our own sequence setup against theirs."],
      f: { pricing: [], features: [{ name: "Visual sequence builder", action: "changed" }], offers: [] },
      b: "Build sequences step by step", c: "Build sequences on a visual canvas with branching conditions" },
    { p: "low", s: "Added CSV column mapping on import",
      w: "A small usability gap closed; not differentiating on its own.",
      a: ["No action needed; log for the quarterly roll-up."],
      f: { pricing: [], features: [{ name: "CSV column mapping", action: "added" }], offers: [] },
      b: "Import contacts from CSV", c: "Import contacts from CSV with custom column mapping" },
  ],
  homepage: [
    { p: "medium", s: "Hero now leads with a 14-day free trial, no card required",
      w: "A card-free trial converts better and sets the expectation buyers bring to our signup.",
      a: ["Compare against our trial friction."],
      f: { pricing: [], features: [], offers: [{ headline: "14-day free trial", detail: "No card required" }] },
      b: "Start your free trial Credit card required", c: "Start your 14-day free trial No credit card required" },
    { p: "low", s: "Swapped the customer logo strip for six enterprise names",
      w: "Social proof is trending upmarket alongside their messaging.",
      a: ["Note the named accounts for the sales team."],
      f: { pricing: [], features: [], offers: [] },
      b: "Trusted by 10,000 growing teams", c: "Trusted by Datadog, Ramp, Rippling, Vanta, Brex and Deel" },
    { p: "medium", s: "Added a live deliverability counter above the fold",
      w: "Puts a hard number against the claim we make qualitatively.",
      a: ["Consider whether we can publish a comparable metric."],
      f: { pricing: [], features: [{ name: "Live deliverability counter", action: "added" }], offers: [] },
      b: "Industry-leading deliverability", c: "99.2% inbox placement, measured across 4.1M emails this week" },
    { once: true, p: "high", s: "Headline shifted from 'cold email tool' to 'revenue engine'",
      w: "Signals a move upmarket toward the buyer our enterprise motion targets.",
      a: ["Watch for matching changes in pricing and careers pages."],
      f: { pricing: [], features: [], offers: [] },
      b: "The cold email tool that books meetings", c: "The revenue engine for outbound teams" },
  ],
  integration: [
    { once: true, p: "high", s: "Native HubSpot two-way sync listed as generally available",
      w: "HubSpot sync is the most requested integration in our pipeline.",
      a: ["Escalate our HubSpot connector timeline."],
      f: { pricing: [], features: [{ name: "HubSpot two-way sync", action: "added" }], offers: [] },
      b: "HubSpot Coming soon", c: "HubSpot Two-way sync Generally available" },
    { p: "medium", s: "Added Slack and Microsoft Teams notification channels",
      w: "Matches integrations we currently list as differentiators.",
      a: ["Update the comparison page."],
      f: { pricing: [], features: [{ name: "Slack notifications", action: "added" }, { name: "Microsoft Teams notifications", action: "added" }], offers: [] },
      b: "Email notifications", c: "Email, Slack and Microsoft Teams notifications" },
    { p: "low", s: "Zapier listing updated with four new triggers",
      w: "Incremental surface area; low immediate impact.",
      a: ["No action needed."],
      f: { pricing: [], features: [{ name: "Zapier triggers", action: "changed" }], offers: [] },
      b: "Zapier 6 triggers available", c: "Zapier 10 triggers available" },
  ],
  customer_story: [
    { once: true, p: "medium", s: "New case study claims 3.2x reply rate at a 400-seat account",
      w: "A quantified enterprise proof point in the segment we are pushing into.",
      a: ["Line up a comparable reference customer."],
      f: { pricing: [], features: [], offers: [] },
      b: "Case studies From teams of all sizes", c: "How a 400-seat sales org lifted reply rates 3.2x" },
    { p: "low", s: "Published two agency case studies with named results",
      w: "Builds credibility in the agency segment.",
      a: ["Add to the competitive brief."],
      f: { pricing: [], features: [], offers: [] },
      b: "Customer stories", c: "Customer stories Agency spotlight: two agencies on scaling outbound" },
    { p: "medium", s: "Case study index reorganised by industry",
      w: "Makes it easier for a buyer to self-identify, which shortens their evaluation.",
      a: ["Review how our own proof is organised."],
      f: { pricing: [], features: [], offers: [] },
      b: "All customer stories", c: "Browse by industry SaaS Agencies Recruiting Financial services" },
  ],
  blog: [
    { p: "low", s: "Published a teardown of cold email deliverability in 2026",
      w: "Content play aimed at the keyword cluster we rank for.",
      a: ["Check ranking movement on the affected terms."],
      f: { pricing: [], features: [], offers: [] },
      b: "Latest posts", c: "Latest posts Cold email deliverability in 2026: a teardown" },
    { once: true, p: "medium", s: "Announced a Series B raise of $40M on the blog",
      w: "Fresh capital usually precedes aggressive pricing and hiring.",
      a: ["Expect pricing pressure; revisit discounting guardrails."],
      f: { pricing: [], features: [], offers: [] },
      b: "Latest posts", c: "Latest posts We raised $40M to build the future of outbound" },
    { p: "low", s: "Started a weekly changelog series",
      w: "Higher shipping visibility makes them look faster than they are.",
      a: ["No action needed."],
      f: { pricing: [], features: [], offers: [] },
      b: "Latest posts", c: "Latest posts Changelog: week of November 23" },
  ],
}

const COMPETITORS = [
  { name: "Lemlist", domain: "lemlist.com", color: "#2563EB" },
  { name: "Apollo", domain: "apollo.io", color: "#7C3AED" },
  { name: "Smartlead", domain: "smartlead.ai", color: "#0891B2" },
  { name: "Instantly", domain: "instantly.ai", color: "#E8833C" },
  { name: "Woodpecker", domain: "woodpecker.co", color: "#8B5CF6" },
]

const PAGES = [
  { path: "/pricing", category: "pricing", label: "Pricing" },
  { path: "/", category: "homepage", label: "Homepage" },
  { path: "/features", category: "product", label: "Features" },
  { path: "/integrations", category: "integration", label: "Integrations" },
  { path: "/customers", category: "customer_story", label: "Customers" },
  { path: "/blog", category: "blog", label: "Blog" },
]

// Deterministic, so re-seeding produces the same spread rather than a new
// random one every run.
let state = 20261129
const rand = () => ((state = (state * 1103515245 + 12345) % 2147483648) / 2147483648)
const slug = (text) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80)

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set.")
  process.exit(1)
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
})

async function resolveWorkspace() {
  const id = process.env.DEMO_WORKSPACE_ID?.trim()
  if (id) {
    const found = await prisma.workspace.findUnique({ where: { id } })
    if (!found) throw new Error(`No workspace with id ${id}`)
    return found
  }

  const newest = await prisma.workspace.findFirst({ orderBy: { createdAt: "desc" } })
  if (!newest) {
    throw new Error("No workspace exists yet. Sign in and create one, then re-run.")
  }
  return newest
}

async function main() {
  const workspace = await resolveWorkspace()
  const owner = await prisma.workspaceMember.findFirst({
    where: { workspaceId: workspace.id },
    orderBy: { createdAt: "asc" },
  })

  // Previous demo rows go first, along with the scans and snapshots that only
  // existed to carry them. Real history is never touched.
  const previous = await prisma.changeEvent.findMany({
    where: { workspaceId: workspace.id, aiModelUsed: DEMO_MODEL },
    select: { id: true, scanId: true, beforeSnapshotId: true, afterSnapshotId: true },
  })
  if (previous.length > 0) {
    const snapshotIds = previous
      .flatMap((e) => [e.beforeSnapshotId, e.afterSnapshotId])
      .filter((id) => id !== null)
    await prisma.changeEvent.deleteMany({ where: { id: { in: previous.map((e) => e.id) } } })
    await prisma.pageSnapshot.deleteMany({ where: { id: { in: snapshotIds } } })
    await prisma.scan.deleteMany({ where: { id: { in: previous.map((e) => e.scanId) } } })
  }

  const now = new Date()
  const pageByKey = new Map()

  for (const competitor of COMPETITORS) {
    const row = await prisma.competitor.upsert({
      where: { workspaceId_domain: { workspaceId: workspace.id, domain: competitor.domain } },
      update: { name: competitor.name, logoColor: competitor.color, isActive: true },
      create: {
        workspaceId: workspace.id,
        name: competitor.name,
        domain: competitor.domain,
        logoColor: competitor.color,
        createdBy: owner?.userId ?? null,
      },
    })

    for (const page of PAGES) {
      const url = `https://${competitor.domain}${page.path}`
      const tracked = await prisma.trackedPage.upsert({
        where: {
          workspaceId_competitorId_url: {
            workspaceId: workspace.id,
            competitorId: row.id,
            url,
          },
        },
        update: { isActive: true, isRemoved: false },
        create: {
          workspaceId: workspace.id,
          competitorId: row.id,
          url,
          category: page.category,
          label: page.label,
          scanIntervalMinutes: 720,
          nextScanAt: new Date(now.getTime() + 3 * 3600_000),
          lastScanStatus: "success",
          lastScannedAt: new Date(now.getTime() - 4 * 3600_000),
        },
      })
      pageByKey.set(`${competitor.domain}:${page.category}`, { tracked, competitorId: row.id })
    }
  }

  // Every allowed (competitor, change) pairing, drawn without replacement, so
  // no company reports the same change twice and news only one company can
  // have made lands on exactly one of them.
  const claimed = new Set()
  const pairs = []
  for (const competitor of COMPETITORS) {
    for (const [category, changes] of Object.entries(CHANGES)) {
      changes.forEach((change, index) => {
        pairs.push({ domain: competitor.domain, category, index, change, sort: rand() })
      })
    }
  }
  pairs.sort((a, b) => a.sort - b.sort)

  let created = 0
  for (const pair of pairs) {
    const key = `${pair.category}:${pair.index}`
    if (pair.change.once) {
      if (claimed.has(key)) continue
      claimed.add(key)
    }

    const target = pageByKey.get(`${pair.domain}:${pair.category}`)
    if (!target) continue

    const at = new Date(now.getTime() - Math.floor(rand() * DAYS * 86_400_000) - 600_000)
    const scan = await prisma.scan.create({
      data: {
        workspaceId: workspace.id,
        trackedPageId: target.tracked.id,
        trigger: "cron",
        status: "success",
        httpStatus: 200,
        startedAt: at,
        finishedAt: new Date(at.getTime() + 4200),
        durationMs: 3200 + Math.floor(rand() * 2400),
      },
    })

    const snapshots = []
    for (const when of [new Date(at.getTime() - 12 * 3600_000), at]) {
      snapshots.push(
        await prisma.pageSnapshot.create({
          data: {
            workspaceId: workspace.id,
            trackedPageId: target.tracked.id,
            scanId: scan.id,
            contentHash: randomUUID().replace(/-/g, ""),
            extractedTextLength: 4000 + Math.floor(rand() * 6000),
            fetchedAt: when,
          },
        })
      )
    }

    // An entry appearing on an index lives on its own page; a pricing or hero
    // change genuinely lives on the tracked page and gets no deep link.
    const isNewEntry = /^(Published|Announced|Started|New case study)/i.test(pair.change.s)
    const sourceUrl = isNewEntry ? `${target.tracked.url}/${slug(pair.change.c)}` : null

    await prisma.changeEvent.create({
      data: {
        workspaceId: workspace.id,
        competitorId: target.competitorId,
        trackedPageId: target.tracked.id,
        scanId: scan.id,
        beforeSnapshotId: snapshots[0].id,
        afterSnapshotId: snapshots[1].id,
        category: pair.category,
        priority: pair.change.p,
        summary: pair.change.s,
        whyItMatters: pair.change.w,
        recommendedAction: pair.change.a[0],
        recommendedActions: pair.change.a,
        evidenceBefore: pair.change.b,
        evidenceAfter: pair.change.c,
        diffExcerpt: `- ${pair.change.b} + ${pair.change.c}`,
        extractedFacts: pair.change.f,
        sourceUrl,
        aiModelUsed: DEMO_MODEL,
        createdAt: at,
      },
    })
    created++
  }

  console.log(
    `Seeded ${created} demo changes across ${COMPETITORS.length} competitors in "${workspace.name}".`
  )
}

main()
  .catch((error) => {
    console.error(error.message ?? error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
