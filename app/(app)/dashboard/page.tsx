import Link from "next/link"
import { redirect } from "next/navigation"
import { Browsers, Export, Pulse, SquaresFour, Warning } from "@phosphor-icons/react/ssr"
import type { ChangePriority, PageCategory } from "@prisma/client"

import { apiFetch } from "@/lib/backend-client"
import { buildInsight } from "@/lib/dashboard-insight"
import { getCurrentWorkspace } from "@/lib/workspace"
import { formatScanDue } from "@/lib/utils"
import { PageHeader } from "@/components/app-shell/page-header"
import { Button } from "@/components/ui/button"
import { AddCompetitorButton } from "@/components/dashboard/add-competitor-cta"
import { ActiveCompetitorsPanel } from "@/components/dashboard/active-competitors-panel"
import { AttentionPanel } from "@/components/dashboard/attention-panel"
import { CategoryWaffle } from "@/components/dashboard/category-waffle"
import { DailyDots, type DailyDatum } from "@/components/dashboard/daily-dots"
import { InsightCard } from "@/components/dashboard/insight-card"
import { MonitoringStatus } from "@/components/dashboard/monitoring-status"
import { NotificationsPreview } from "@/components/dashboard/notifications-preview"
import { OverviewTabs } from "@/components/dashboard/overview-tabs"
import { QuickActions } from "@/components/dashboard/quick-actions"
import { StatCards, type OverviewStat } from "@/components/dashboard/stat-cards"
import { SetupGuide, type SetupState } from "@/components/dashboard/setup-guide"

type DashboardSummary = {
  activeCompetitorCount: number
  urgentCount: number
  priorUrgentCount: number
  period: { start: string; end: string }
  categoryBreakdown: { category: PageCategory; count: number; priorCount: number }[]
  dailyBreakdown: DailyDatum[]
  attentionChanges: {
    id: string
    summary: string
    whyItMatters: string
    recommendedAction: string
    priority: ChangePriority
    category: PageCategory
    extractedFacts: unknown
    createdAt: string
    competitor: { name: string }
  }[]
  topCompetitors: { id: string; name: string; changeCount: number }[]
  stats: {
    trackedPageCount: number
    monthChangeCount: number
    weekChangeCount: number
    priorWeekChangeCount: number
    totalChangeCount: number
    nextScanAt: string | null
  }
  setup: Omit<SetupState, "nextScanAt"> & { nextScanAt: string | null }
}

const rangeFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" })

/** The line under the greeting is the only place the page can say where the
 * workspace actually stands, so it tracks the same four stages the setup rail
 * does rather than repeating one sentence at every stage. */
function setupSubtitle(setup: SetupState) {
  if (!setup.competitorAdded) {
    return "Add your first competitor and IntelFlock starts watching the pages that matter."
  }
  if (!setup.pagesTracked) {
    return "Choose the pages worth watching. The first reading follows straight after."
  }
  if (!setup.baselineComplete) {
    return "Your pages are queued. We take a baseline first, then report what moves against it."
  }
  return "Monitoring is live. Your first brief lands here the moment a watched page moves."
}

/** The two things the overview lets you do: read the whole feed, or add
 * another competitor to it. */
function OverviewActions({ workspaceId }: { workspaceId: string }) {
  return (
    <>
      <Button
        variant="outline"
        size="lg"
        nativeButton={false}
        render={<Link href="/notifications" />}
      >
        <Export />
        Change feed
      </Button>
      <AddCompetitorButton workspaceId={workspaceId} />
    </>
  )
}

export default async function DashboardPage() {
  const workspace = await getCurrentWorkspace()
  if (!workspace) {
    redirect("/onboarding")
  }

  const {
    activeCompetitorCount,
    urgentCount,
    priorUrgentCount,
    period,
    categoryBreakdown,
    dailyBreakdown,
    attentionChanges: rawAttentionChanges,
    topCompetitors,
    stats,
    setup: rawSetup,
  } = await apiFetch<DashboardSummary>(
    { id: workspace.userId, email: workspace.userEmail },
    `/dashboard?workspaceId=${workspace.id}`
  )

  const attentionChanges = rawAttentionChanges.map((c) => ({
    ...c,
    createdAt: new Date(c.createdAt),
  }))

  const setup: SetupState = {
    ...rawSetup,
    nextScanAt: rawSetup.nextScanAt ? new Date(rawSetup.nextScanAt) : null,
  }

  const range = `${rangeFormatter.format(new Date(period.start))} – ${rangeFormatter.format(new Date(period.end))}`

  // The rail is only shown while a step is still the user's to take. Once the
  // pages are in, the remaining two belong to the scanner, and a checklist
  // nobody can act on is worse than the dashboard it replaces.
  if (!setup.pagesTracked) {
    return (
      <>
        <PageHeader
          icon={SquaresFour}
          title="Overview"
          meta="Getting set up"
          description={setupSubtitle(setup)}
          action={<OverviewActions workspaceId={workspace.id} />}
        />

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex flex-col gap-5">
            <SetupGuide setup={setup} workspaceId={workspace.id} />
            <QuickActions workspaceId={workspace.id} />
          </div>
          <NotificationsPreview />
        </div>
      </>
    )
  }

  const headlineStats: OverviewStat[] = [
    {
      label: "Changes detected",
      value: String(stats.weekChangeCount),
      icon: Pulse,
      delta: {
        value: stats.weekChangeCount - stats.priorWeekChangeCount,
        tone: "watch",
      },
      caption: "vs the week before",
    },
    {
      label: "Needs attention",
      value: String(urgentCount),
      icon: Warning,
      accent: urgentCount > 0 ? "alert" : "neutral",
      delta: { value: urgentCount - priorUrgentCount, tone: "watch" },
      caption: "high and critical",
    },
    {
      label: "Pages watched",
      value: String(stats.trackedPageCount),
      icon: Browsers,
      caption: `across ${activeCompetitorCount} ${activeCompetitorCount === 1 ? "competitor" : "competitors"}`,
    },
  ]

  const insight = buildInsight({
    weekChangeCount: stats.weekChangeCount,
    priorWeekChangeCount: stats.priorWeekChangeCount,
    urgentCount,
    trackedPageCount: stats.trackedPageCount,
    activeCompetitorCount,
    nextScanAt: stats.nextScanAt ? new Date(stats.nextScanAt) : null,
    categories: categoryBreakdown,
    days: dailyBreakdown.map((day) => ({
      date: day.date,
      total: day.low + day.medium + day.high + day.critical,
    })),
  })

  return (
    <>
      <PageHeader
        icon={SquaresFour}
        title="Overview"
        meta="Last 7 days"
        action={<OverviewActions workspaceId={workspace.id} />}
      />

      {!setup.firstChangeDetected && (
        <MonitoringStatus
          baselineComplete={setup.baselineComplete}
          trackedPageCount={setup.trackedPageCount}
          nextScanAt={setup.nextScanAt}
        />
      )}

      <OverviewTabs
        range={range}
        meta={`${stats.weekChangeCount} ${stats.weekChangeCount === 1 ? "change" : "changes"} across ${stats.trackedPageCount} watched ${stats.trackedPageCount === 1 ? "page" : "pages"} · next scan ${formatScanDue(setup.nextScanAt)}`}
        stats={<StatCards stats={headlineStats} />}
        analysis={
          setup.firstChangeDetected ? (
            /* The two columns bottom-align: the reading and the breakdown
               are one block, and a ragged foot makes them look like two
               unrelated stacks that happen to sit side by side. */
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
              <CategoryWaffle data={categoryBreakdown} />
              <div className="flex flex-col gap-5">
                <InsightCard insight={insight} />
                <DailyDots days={dailyBreakdown} className="flex-1" />
              </div>
            </div>
          ) : (
            /* Nothing has been detected yet, so an empty honeycomb and a flat
             * dot grid would say less than the things worth doing while you
             * wait for the first reading. */
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
              <QuickActions workspaceId={workspace.id} />
              <NotificationsPreview />
            </div>
          )
        }
        competitors={
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <ActiveCompetitorsPanel competitors={topCompetitors} />
            <QuickActions workspaceId={workspace.id} />
          </div>
        }
        activity={<AttentionPanel changes={attentionChanges} />}
      />
    </>
  )
}
