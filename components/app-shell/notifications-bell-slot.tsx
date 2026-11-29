import type { ChangePriority } from "@prisma/client"

import { apiFetch } from "@/lib/backend-client"
import { getCurrentWorkspace } from "@/lib/workspace"
import { NotificationsBell } from "@/components/app-shell/notifications-bell"

const RECENT_WINDOW_MS = 24 * 60 * 60 * 1000

function isRecentChange(createdAt: Date) {
  return Date.now() - createdAt.getTime() < RECENT_WINDOW_MS
}

/** The bell lives in each page's own header rather than in a bar above them,
 * so it fetches its own queue. No status parameter, so this is the review
 * queue: changes still waiting on someone, not ones already settled. */
export async function NotificationsBellSlot() {
  const workspace = await getCurrentWorkspace()
  if (!workspace) return null

  const { changes, counts } = await apiFetch<{
    changes: {
      id: string
      summary: string
      priority: ChangePriority
      competitorName: string
      createdAt: string
    }[]
    counts: { review: number }
  }>(
    { id: workspace.userId, email: workspace.userEmail },
    `/notifications?workspaceId=${workspace.id}`
  )

  const recentChanges = changes.slice(0, 5).map((change) => {
    const createdAt = new Date(change.createdAt)
    return {
      id: change.id,
      summary: change.summary,
      priority: change.priority,
      competitorName: change.competitorName,
      createdAt,
      isRecent: isRecentChange(createdAt),
    }
  })

  return <NotificationsBell changes={recentChanges} reviewCount={counts.review} />
}
