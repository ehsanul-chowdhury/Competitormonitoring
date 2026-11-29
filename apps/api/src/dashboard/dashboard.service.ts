import { Injectable } from "@nestjs/common"

import { PrismaService } from "../prisma/prisma.service.js"
import { scopedDb } from "../prisma/scoped-db.js"
import type { PageCategory } from "../common/page-categories.js"

function daysAgo(count: number) {
  return new Date(Date.now() - count * 24 * 60 * 60 * 1000)
}

const CHANGE_PRIORITIES = ["low", "medium", "high", "critical"] as const

type PriorityCounts = Record<(typeof CHANGE_PRIORITIES)[number], number>

/** Local midnight for the day `offset` days before today. The charts are read
 * against the reader's own calendar, so the buckets have to start where their
 * day does rather than at a UTC boundary that can fall mid-afternoon. */
function startOfDayAgo(offset: number) {
  const day = new Date()
  day.setHours(0, 0, 0, 0)
  day.setDate(day.getDate() - offset)
  return day
}

function emptyPriorityCounts(): PriorityCounts {
  return { low: 0, medium: 0, high: 0, critical: 0 }
}

/**
 * Triage decides what still asks for attention, not what happened. A change
 * someone dismissed drops off this page; the 30-day volume and the most-active
 * ranking below stay raw, because those report how the market moved and
 * nobody's reading decision changes that.
 *
 * Spelled as an explicit OR rather than `{ not: "dismissed" }` so the
 * untriaged rows — where the column is still null — are unambiguously in.
 */
const NEEDS_ATTENTION = {
  OR: [{ feedback: null }, { feedback: "useful" as const }],
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(workspaceId: string) {
    const db = scopedDb(this.prisma, workspaceId)

    const weekAgo = daysAgo(7)
    const monthAgo = daysAgo(30)
    // The overview reads a rolling week against the week before it, so every
    // headline number can carry a delta instead of standing on its own.
    const priorWeekStart = daysAgo(14)
    // Seven calendar days ending today, which is what the per-day chart plots.
    const windowStart = startOfDayAgo(6)

    const [
      activeCompetitorCount,
      urgentCount,
      attentionChanges,
      topCompetitors,
      trackedPageCount,
      completedScanCount,
      totalChangeCount,
      nextDuePage,
      monthChangeCount,
      weekChangeCount,
      priorWeekChangeCount,
      priorUrgentCount,
      fortnightChanges,
    ] = await Promise.all([
        db.competitor.count({ where: { isActive: true } }),
        db.changeEvent.count({
          where: {
            priority: { in: ["high", "critical"] },
            createdAt: { gte: weekAgo },
            ...NEEDS_ATTENTION,
          },
        }),
        // Scoped to the same 7-day window and the same triage filter as
        // urgentCount above, so the number in the subtitle and the list
        // underneath always tell the same story.
        db.changeEvent.findMany({
          where: {
            priority: { in: ["high", "critical"] },
            createdAt: { gte: weekAgo },
            ...NEEDS_ATTENTION,
          },
          select: {
            id: true,
            summary: true,
            whyItMatters: true,
            extractedFacts: true,
            sourceUrl: true,
            recommendedAction: true,
            priority: true,
            category: true,
            createdAt: true,
            competitor: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 5,
        }),
        // Ranked by changes in the last 30 days rather than lifetime total, so
        // a competitor tracked for months doesn't stay "most active" forever
        // on the strength of changes that happened long ago.
        db.changeEvent.groupBy({
          by: ["competitorId"],
          where: { createdAt: { gte: monthAgo } },
          _count: { competitorId: true },
          orderBy: { _count: { competitorId: "desc" } },
          take: 5,
        }),
        // The three signals the setup checklist reads. Each is a plain
        // existence check rather than a stored flag, so the list can never
        // disagree with what the workspace actually contains.
        db.trackedPage.count(),
        // "success" wrote a snapshot; "skipped_no_change" means a baseline
        // already existed and nothing moved. Either way the pipeline has
        // run end to end, which is what the checklist is reporting.
        db.scan.count({ where: { status: { in: ["success", "skipped_no_change"] } } }),
        db.changeEvent.count(),
        // What the workspace is actually waiting for while the baseline runs.
        // Quoting the real due time beats quoting a worst case: a page due in
        // four minutes and one due tomorrow are a different wait entirely.
        db.trackedPage.findFirst({
          where: { isActive: true, isRemoved: false },
          orderBy: { nextScanAt: "asc" },
          select: { nextScanAt: true },
        }),
        db.changeEvent.count({ where: { createdAt: { gte: monthAgo } } }),
        db.changeEvent.count({ where: { createdAt: { gte: weekAgo } } }),
        db.changeEvent.count({
          where: { createdAt: { gte: priorWeekStart, lt: weekAgo } },
        }),
        db.changeEvent.count({
          where: {
            priority: { in: ["high", "critical"] },
            createdAt: { gte: priorWeekStart, lt: weekAgo },
            ...NEEDS_ATTENTION,
          },
        }),
        // Both weeks in one pass, bucketed below. A week of changes is small
        // enough to count in memory, and two grouped queries plus a per-day
        // query would be three round trips for the same rows.
        db.changeEvent.findMany({
          where: { createdAt: { gte: priorWeekStart } },
          select: { category: true, priority: true, createdAt: true },
        }),
      ])

    const activeCompetitorsById = new Map(
      (
        await db.competitor.findMany({
          where: {
            isActive: true,
            id: { in: topCompetitors.map((row) => row.competitorId) },
          },
          select: { id: true, name: true },
        })
      ).map((competitor) => [competitor.id, competitor.name])
    )

    // One pass over the fortnight fills both the category split (this week
    // against last week) and the per-day column chart.
    const categoryCounts = new Map<PageCategory, { count: number; priorCount: number }>()
    const dayCounts = new Map<number, PriorityCounts>()

    for (const change of fortnightChanges) {
      const thisWeek = change.createdAt >= weekAgo
      const bucket = categoryCounts.get(change.category) ?? { count: 0, priorCount: 0 }
      if (thisWeek) bucket.count += 1
      else bucket.priorCount += 1
      categoryCounts.set(change.category, bucket)

      if (change.createdAt < windowStart) continue
      const day = new Date(change.createdAt)
      day.setHours(0, 0, 0, 0)
      const counts = dayCounts.get(day.getTime()) ?? emptyPriorityCounts()
      counts[change.priority] += 1
      dayCounts.set(day.getTime(), counts)
    }

    const categoryBreakdown = [...categoryCounts.entries()]
      .map(([category, counts]) => ({ category, ...counts }))
      // Ranked by the current week, since that is what the chart draws; a
      // category that was busy last week and silent this one belongs at the
      // bottom of the legend, not the top.
      .sort((a, b) => b.count - a.count || b.priorCount - a.priorCount)

    // Emitted for all seven days whether or not anything landed, so the chart
    // can show a quiet Sunday as a gap rather than dropping the column.
    const dailyBreakdown = Array.from({ length: 7 }, (_, index) => {
      const day = startOfDayAgo(6 - index)
      return {
        date: day.toISOString(),
        ...(dayCounts.get(day.getTime()) ?? emptyPriorityCounts()),
      }
    })

    const mostActive = topCompetitors
      .filter((row) => activeCompetitorsById.has(row.competitorId))
      .map((row) => ({
        id: row.competitorId,
        name: activeCompetitorsById.get(row.competitorId)!,
        changeCount: row._count.competitorId,
      }))

    return {
      activeCompetitorCount,
      urgentCount,
      attentionChanges,
      topCompetitors: mostActive,
      priorUrgentCount,
      period: { start: windowStart.toISOString(), end: new Date().toISOString() },
      categoryBreakdown,
      dailyBreakdown,
      stats: {
        trackedPageCount,
        monthChangeCount,
        weekChangeCount,
        priorWeekChangeCount,
        totalChangeCount,
        nextScanAt: nextDuePage?.nextScanAt ?? null,
      },
      setup: {
        competitorAdded: activeCompetitorCount > 0,
        pagesTracked: trackedPageCount > 0,
        baselineComplete: completedScanCount > 0,
        firstChangeDetected: totalChangeCount > 0,
        trackedPageCount,
        nextScanAt: nextDuePage?.nextScanAt ?? null,
      },
    }
  }
}
