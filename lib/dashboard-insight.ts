import {
  Browsers,
  CalendarBlank,
  ClockCountdown,
  Target,
  Tag,
  Warning,
} from "@phosphor-icons/react/ssr"

import { PAGE_CATEGORY_LABELS, type PageCategory } from "@/lib/page-categories"
import { formatScanDue } from "@/lib/utils"
import type { Insight } from "@/components/dashboard/insight-card"

type InsightInput = {
  weekChangeCount: number
  priorWeekChangeCount: number
  urgentCount: number
  trackedPageCount: number
  activeCompetitorCount: number
  nextScanAt: Date | null
  categories: { category: PageCategory; count: number; priorCount: number }[]
  days: { date: string; total: number }[]
}

const dayFormatter = new Intl.DateTimeFormat("en", { weekday: "long" })

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

/** Names the direction of the week rather than describing the chart again.
 * A quarter either way is the threshold: smaller than that on a handful of
 * changes is noise, and calling it a trend would be overstating it. */
function activityTag(current: number, prior: number) {
  if (prior === 0) return current > 0 ? "First readings" : "Quiet week"
  if (current >= prior * 1.25) return "Activity up"
  if (current <= prior * 0.75) return "Activity down"
  return "Steady week"
}

/**
 * The week read back in one sentence. Every number in it is counted from the
 * change log, so the card never claims something the charts beside it
 * contradict — and when there is nothing to report it says that plainly
 * rather than reaching for a pattern that isn't there.
 */
export function buildInsight(input: InsightInput): Insight {
  const {
    weekChangeCount,
    priorWeekChangeCount,
    urgentCount,
    trackedPageCount,
    activeCompetitorCount,
    nextScanAt,
    categories,
    days,
  } = input

  if (weekChangeCount === 0) {
    return {
      tag: "Quiet week",
      headline:
        priorWeekChangeCount > 0
          ? `Nothing moved in the last 7 days, after ${plural(priorWeekChangeCount, "change")} the week before. Your pages are still being read on schedule.`
          : "Nothing has moved on your watched pages in the last 7 days. We keep reading them and will say so the moment one does.",
      figures: [
        { value: String(trackedPageCount), caption: "Pages watched", icon: Browsers },
        {
          value: String(activeCompetitorCount),
          caption: "Competitors tracked",
          icon: Target,
        },
        {
          // The figure boxes are one line wide, so this stays terse; the
          // long form ("queued for the next pass") belongs in prose.
          value: nextScanAt ? formatScanDue(nextScanAt).replace(/^due /, "") : "Queued",
          caption: "Next scan",
          icon: ClockCountdown,
        },
      ],
    }
  }

  const leader = categories[0]
  const share = leader ? Math.round((leader.count / weekChangeCount) * 100) : 0
  const leaderLabel = leader ? PAGE_CATEGORY_LABELS[leader.category] : ""
  const leaderDelta = leader ? leader.count - leader.priorCount : 0

  const busiest = days.reduce(
    (best, day) => (day.total > best.total ? day : best),
    days[0] ?? { date: new Date().toISOString(), total: 0 }
  )

  const movement =
    leaderDelta > 0
      ? `, ${leaderDelta} more than the week before`
      : leaderDelta < 0
        ? `, ${Math.abs(leaderDelta)} fewer than the week before`
        : ""

  const urgency =
    urgentCount > 0
      ? `${plural(urgentCount, "change")} still need a decision.`
      : "Nothing this week was flagged as urgent."

  return {
    tag: activityTag(weekChangeCount, priorWeekChangeCount),
    headline: leader
      ? `${leaderLabel} pages drove ${share}% of this week's movement — ${leader.count} of ${weekChangeCount} changes${movement}. ${urgency}`
      : `${plural(weekChangeCount, "change")} across your watched pages this week. ${urgency}`,
    figures: [
      {
        value: String(leader?.count ?? weekChangeCount),
        caption: leader ? `${leaderLabel} changes` : "Changes this week",
        icon: Tag,
      },
      { value: String(urgentCount), caption: "Need a decision", icon: Warning },
      {
        value: busiest.total > 0 ? dayFormatter.format(new Date(busiest.date)) : "—",
        caption: busiest.total > 0 ? `Busiest day · ${busiest.total}` : "No busiest day",
        icon: CalendarBlank,
      },
    ],
  }
}
