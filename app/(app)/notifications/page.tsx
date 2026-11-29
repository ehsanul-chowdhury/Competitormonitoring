import Link from "next/link"
import { redirect } from "next/navigation"
import {
  Bell,
  CheckCircle,
  ThumbsDown,
  ThumbsUp,
  Tray,
} from "@phosphor-icons/react/ssr"
import type { ChangePriority } from "@prisma/client"

import { apiFetch } from "@/lib/backend-client"
import { getCurrentWorkspace } from "@/lib/workspace"
import type { PageCategory } from "@/lib/page-categories"
import { PageHeader } from "@/components/app-shell/page-header"
import { ChangeCard } from "@/components/changes/change-card"
import { ChangeFilters, type FeedCounts } from "@/components/changes/change-filters"
import type { ChangeFeedback } from "@/components/changes/change-triage"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Button } from "@/components/ui/button"

const PAGE_SIZE = 20

type FeedStatus = keyof FeedCounts

type ChangeRow = {
  id: string
  category: PageCategory
  priority: ChangePriority
  summary: string
  whyItMatters: string
  recommendedAction: string
  recommendedActions: string[]
  aiModelUsed: string | null
  diffExcerpt: string | null
  extractedFacts: unknown
  sourceUrl: string | null
  createdAt: Date
  competitorName: string
  pageUrl: string
  pageLabel: string | null
  feedback: ChangeFeedback
}

type NotificationsResponse = {
  competitors: { id: string; name: string }[]
  changes: (Omit<ChangeRow, "createdAt"> & { createdAt: string })[]
  count: number
  counts: FeedCounts
  status: FeedStatus
  page: number
  pageSize: number
}

/** Each bucket is empty for a different reason, and the reason is the only
 * thing worth saying. A cleared review queue in particular is an achievement,
 * not a missing feature. */
function emptyState(status: FeedStatus, counts: FeedCounts, hasFilters: boolean) {
  if (hasFilters) {
    return {
      icon: Tray,
      title: "No changes match these filters",
      description: "Try a different search, or clear the filters.",
    }
  }

  switch (status) {
    case "review":
      return counts.all === 0
        ? {
            icon: Tray,
            title: "No changes yet",
            description:
              "Once your tracked pages are scanned, meaningful updates will show up here.",
          }
        : {
            icon: CheckCircle,
            title: "Review queue is clear",
            description:
              "Everything picked up so far has been triaged. The next change a scan finds lands here.",
          }
    case "useful":
      return {
        icon: ThumbsUp,
        title: "Nothing marked useful yet",
        description:
          "Changes you mark useful collect here, as the short record of what actually mattered.",
      }
    case "dismissed":
      return {
        icon: ThumbsDown,
        title: "Nothing dismissed",
        description:
          "Changes you mark as noise end up here, out of the review queue and off the overview.",
      }
    case "all":
      return {
        icon: Tray,
        title: "No changes yet",
        description:
          "Once your tracked pages are scanned, meaningful updates will show up here.",
      }
  }
}

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const params = await searchParams
  const workspace = await getCurrentWorkspace()
  if (!workspace) {
    redirect("/onboarding")
  }

  const query = new URLSearchParams({ workspaceId: workspace.id })
  for (const key of [
    "page",
    "competitor_id",
    "category",
    "priority",
    "q",
    "status",
  ] as const) {
    if (params[key]) query.set(key, params[key]!)
  }

  const {
    competitors,
    changes: rawChanges,
    count,
    counts,
    status,
  } = await apiFetch<NotificationsResponse>(
    { id: workspace.userId, email: workspace.userEmail },
    `/notifications?${query.toString()}`
  )

  const changes: ChangeRow[] = rawChanges.map((c) => ({ ...c, createdAt: new Date(c.createdAt) }))
  const page = Number(params.page ?? "0")
  const offset = page * PAGE_SIZE

  const hasFilters = Boolean(
    params.q || params.competitor_id || params.category || params.priority
  )

  const empty = emptyState(status, counts, hasFilters)

  return (
    <>
      <PageHeader
        icon={Bell}
        title="Change feed"
        meta={`${count} ${count === 1 ? "change" : "changes"}`}
        description="Everything caught across your tracked pages. Mark each one useful or not, and the queue stays down to what you haven't read."
      />

      <ChangeFilters competitors={competitors} counts={counts} status={status} />

      {!changes.length ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <empty.icon />
            </EmptyMedia>
            <EmptyTitle>{empty.title}</EmptyTitle>
            <EmptyDescription>{empty.description}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {changes.map((change) => (
            <ChangeCard key={change.id} change={change} workspaceId={workspace.id} />
          ))}
        </div>
      )}

      {count > PAGE_SIZE && (
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            disabled={page === 0}
            nativeButton={false}
            render={
              <Link
                href={{
                  pathname: "/notifications",
                  query: { ...params, page: String(Math.max(0, page - 1)) },
                }}
              >
                Previous
              </Link>
            }
          />
          <span className="text-sm text-muted-foreground">
            Page {page + 1} of {Math.ceil(count / PAGE_SIZE)}
          </span>
          <Button
            variant="outline"
            disabled={offset + PAGE_SIZE >= count}
            nativeButton={false}
            render={
              <Link
                href={{
                  pathname: "/notifications",
                  query: { ...params, page: String(page + 1) },
                }}
              >
                Next
              </Link>
            }
          />
        </div>
      )}
    </>
  )
}
