"use client"

import Link from "next/link"
import { BellSimple, Clock, Tray } from "@phosphor-icons/react/ssr"
import type { ChangePriority } from "@prisma/client"

import { cn, formatRelativeTime, avatarToneForName } from "@/lib/utils"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export type RecentChange = {
  id: string
  summary: string
  priority: ChangePriority
  competitorName: string
  createdAt: Date
  isRecent: boolean
}

/**
 * The bell carries the review queue, so its count is how many changes are
 * still waiting on someone rather than how many arrived recently. A number
 * nobody can bring down isn't worth a badge.
 */
export function NotificationsBell({
  changes,
  reviewCount,
}: {
  changes: RecentChange[]
  reviewCount: number
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative size-10 rounded-full border border-border bg-card hover:bg-sidebar-accent/60"
            aria-label={
              reviewCount > 0
                ? `Change feed, ${reviewCount} waiting for review`
                : "Change feed"
            }
          >
            <BellSimple />
            {reviewCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white ring-2 ring-card tabular-nums">
                {reviewCount > 9 ? "9+" : reviewCount}
              </span>
            )}
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-96 p-0">
        <div className="flex items-center justify-between px-4 py-3.5">
          <span className="text-base font-semibold">
            Needs review
            {reviewCount > 0 && (
              <span className="pl-1.5 font-normal text-muted-foreground tabular-nums">
                {reviewCount}
              </span>
            )}
          </span>
          <Link
            href="/notifications"
            className="text-sm font-medium text-muted-foreground hover:text-foreground hover:underline"
          >
            Open feed
          </Link>
        </div>

        {changes.length === 0 ? (
          <div className="flex flex-col items-center gap-2 border-t px-4 py-10 text-center text-sm text-muted-foreground">
            <Tray className="size-6" />
            Nothing waiting for review.
          </div>
        ) : (
          <div className="flex flex-col">
            {changes.map((change) => (
              <Link
                key={change.id}
                href="/notifications"
                className="flex items-start gap-3 border-t px-4 py-3.5 transition-colors hover:bg-muted/60"
              >
                <Avatar className="size-10 shrink-0">
                  <AvatarFallback
                    className={cn(
                      "text-sm font-semibold",
                      avatarToneForName(change.competitorName)
                    )}
                  >
                    {change.competitorName.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-sm font-semibold">
                    {change.competitorName}
                  </span>
                  <span className="line-clamp-1 text-sm text-muted-foreground">
                    {change.summary}
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="size-3.5" />
                    {formatRelativeTime(change.createdAt)}
                  </span>
                </div>

                {change.isRecent && (
                  <span
                    className="mt-1.5 size-2 shrink-0 rounded-full bg-destructive"
                    aria-label="Unread"
                  />
                )}
              </Link>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
