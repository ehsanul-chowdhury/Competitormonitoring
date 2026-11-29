import Link from "next/link"
import { Bell, Funnel, Plug, UsersThree } from "@phosphor-icons/react/ssr"

import { AddCompetitorCard } from "@/components/dashboard/add-competitor-cta"
import { Badge } from "@/components/ui/badge"

/** Only the primary card carries colour. Giving all five a tinted tile spends
 * the palette on navigation and leaves nothing to mark the one action that
 * actually moves the workspace forward. */
const ACTIONS = [
  {
    href: "/notifications",
    icon: Bell,
    title: "Open the change feed",
    description: "Every move we catch, newest first.",
  },
  {
    href: "/competitors",
    icon: Funnel,
    title: "Adjust relevance",
    description: "Pause the pages that only add noise.",
  },
  {
    href: "/team",
    icon: UsersThree,
    title: "Manage organization",
    description: "Invite teammates and review roles.",
  },
  {
    href: "/integrations",
    icon: Plug,
    title: "Integrate a tool",
    description: "Slack, webhooks and digests.",
    note: "Soon",
  },
]

export function QuickActions({ workspaceId }: { workspaceId: string }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[11px] leading-4 font-semibold tracking-[0.12em] text-muted-foreground uppercase">
        Quick actions
      </h2>

      <div className="grid gap-3 sm:grid-cols-2">
        <AddCompetitorCard workspaceId={workspaceId} />

        {ACTIONS.map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className="group flex flex-col gap-3 rounded-2xl border border-border bg-card shadow-card p-5 transition-all hover:border-brand/40 hover:shadow-card-hover"
          >
            <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-colors group-hover:text-foreground">
              <action.icon className="size-4.5" />
            </span>
            <span className="flex flex-col gap-1">
              <span className="flex items-center gap-1.5 text-[15px] leading-5 font-semibold tracking-[-0.014em]">
                {action.title}
                {action.note && (
                  <Badge variant="outline" className="text-muted-foreground">
                    {action.note}
                  </Badge>
                )}
              </span>
              <span className="min-h-10 text-sm leading-5 text-muted-foreground">
                {action.description}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
