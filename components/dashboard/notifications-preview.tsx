import Link from "next/link"
import { ArrowElbowDownRight, ArrowRight } from "@phosphor-icons/react/ssr"

import { CategoryBadge, PriorityBadge } from "@/components/changes/change-badges"
import { Badge } from "@/components/ui/badge"

/** The rail an empty workspace would otherwise fill with "nothing yet". Saying
 * a thing is empty tells you less than showing what will fill it, so the panel
 * carries one invented entry in the real shape — fenced off by a dashed edge
 * and an Example badge so it can't be read as live data. */
export function NotificationsPreview() {
  return (
    <section className="flex flex-col rounded-2xl border border-border bg-card shadow-card">
      <header className="flex flex-col gap-1 p-5 pb-3">
        <h2 className="text-base leading-6 font-semibold tracking-[-0.016em]">
          Latest changes
        </h2>
        <p className="text-sm leading-5 text-muted-foreground">
          Nothing yet. Important moves land here once a scan finds one.
        </p>
      </header>

      <div className="mx-5 mb-4 flex flex-col gap-2 rounded-lg border border-dashed border-border p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">Northwind</span>
          <Badge variant="outline" className="text-muted-foreground">
            Example
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <PriorityBadge priority="high" />
          <CategoryBadge category="pricing" />
          <span className="ml-auto text-xs text-muted-foreground">2h ago</span>
        </div>
        <p className="text-sm leading-5 font-medium">
          Enterprise tier dropped its “contact sales” gate for a $499 per seat
          list price.
        </p>
        <p className="flex items-start gap-1.5 text-[13px] leading-5 text-muted-foreground">
          <ArrowElbowDownRight className="mt-0.5 size-3.5 shrink-0" />
          <span>
            <span className="font-medium text-foreground">Do next: </span>
            Re-check the enterprise deals in flight against the new price.
          </span>
        </p>
      </div>

      <Link
        href="/notifications"
        className="group flex items-center justify-between gap-2 border-t border-border px-5 py-3 text-sm font-medium transition-colors hover:bg-muted/50"
      >
        Open the feed
        <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </Link>
    </section>
  )
}
