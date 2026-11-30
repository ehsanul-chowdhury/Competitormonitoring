import Link from "next/link"
import {
  ArrowElbowDownRight,
  ArrowRight,
  CheckCircle,
} from "@phosphor-icons/react/ssr"
import type { ChangePriority } from "@prisma/client"

import type { PageCategory } from "@/lib/page-categories"
import { formatRelativeTime } from "@/lib/utils"
import {
  ChangeKindBadge,
  PriorityBadge,
} from "@/components/changes/change-badges"
import { Button } from "@/components/ui/button"

export type AttentionChange = {
  id: string
  summary: string
  whyItMatters: string
  recommendedAction: string
  priority: ChangePriority
  category: PageCategory
  /** Unvalidated JSON from the database; the badge parses it. */
  extractedFacts: unknown
  createdAt: Date
  competitor: { name: string }
}

export function AttentionPanel({ changes }: { changes: AttentionChange[] }) {
  return (
    <section className="flex flex-col rounded-2xl border border-border bg-card shadow-card">
      <header className="flex items-center justify-between gap-3 border-b border-border p-5">
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] leading-4 font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            This week
          </span>
          <h2 className="text-base leading-6 font-semibold tracking-[-0.016em]">
            Needs your attention
          </h2>
        </div>
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link href="/notifications" />}
        >
          View all
          <ArrowRight />
        </Button>
      </header>

      {changes.length === 0 ? (
        /* An empty week is a result, not a gap: say so, and point at the feed
         * where the quieter changes are still waiting to be read. */
        <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <span className="flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <CheckCircle className="size-5" />
          </span>
          <p className="text-sm font-medium">Nothing urgent this week</p>
          <p className="max-w-[40ch] text-sm text-muted-foreground">
            Lower-priority moves are still being collected. The feed has
            everything we picked up.
          </p>
          <Link
            href="/notifications"
            className="mt-1 text-sm font-medium text-brand hover:underline"
          >
            Open the feed
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {changes.map((change) => (
            <li key={change.id} className="flex flex-col gap-2 p-5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="text-sm font-semibold text-foreground">
                  {change.competitor.name}
                </span>
                <PriorityBadge priority={change.priority} />
                <ChangeKindBadge facts={change.extractedFacts} category={change.category} />
                <span className="ml-auto">{formatRelativeTime(change.createdAt)}</span>
              </div>
              <p className="text-sm font-medium">{change.summary}</p>
              <p className="text-sm text-muted-foreground">{change.whyItMatters}</p>
              {/* The recommended action is the only line anyone has to do
                  something about, so it gets a surface of its own rather than
                  being the third paragraph in a stack of three. */}
              <p className="flex items-start gap-1.5 rounded-lg bg-muted/40 p-3 text-sm text-muted-foreground">
                <ArrowElbowDownRight className="mt-0.5 size-4 shrink-0" />
                <span>
                  <span className="font-medium text-foreground">Do next: </span>
                  {change.recommendedAction}
                </span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
