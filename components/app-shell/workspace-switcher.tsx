"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CaretUpDown, Check, Gear, Plus } from "@phosphor-icons/react/ssr"

import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Spinner } from "@/components/ui/spinner"

export type SwitchableWorkspace = {
  id: string
  name: string
  slug: string
}

function initialsFor(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return "W"
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

function WorkspaceAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-[11px] font-semibold text-brand",
        className
      )}
    >
      {initialsFor(name)}
    </span>
  )
}

export function WorkspaceSwitcher({
  workspaces,
  activeWorkspaceId,
  compact = false,
}: {
  workspaces: SwitchableWorkspace[]
  activeWorkspaceId: string
  /** Sits inside the brand lockup, which already shows which workspace is
   * active, so the trigger shrinks to the affordance to change it. */
  compact?: boolean
}) {
  const router = useRouter()
  const [switchingId, setSwitchingId] = useState<string | null>(null)

  const active =
    workspaces.find((workspace) => workspace.id === activeWorkspaceId) ?? workspaces[0]

  async function onSelect(workspaceId: string) {
    if (workspaceId === activeWorkspaceId) return
    setSwitchingId(workspaceId)

    const res = await fetch("/api/workspaces/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId }),
    })

    setSwitchingId(null)
    if (!res.ok) return

    router.push("/dashboard")
    router.refresh()
  }

  if (!active) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          compact ? (
            <button
              type="button"
              aria-label={`Switch workspace, currently ${active.name}`}
              className="-mx-1 flex min-w-0 max-w-full items-center gap-0.5 rounded px-1 text-left text-xs leading-4 text-muted-foreground transition-colors hover:text-foreground aria-expanded:text-foreground group-data-[collapsible=icon]:hidden"
            >
              <span className="truncate">{active.name}</span>
              <CaretUpDown className="size-3.5 shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-sidebar-border bg-card px-2.5 text-left transition-colors hover:border-brand/40 hover:bg-sidebar-accent/50 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:border-transparent group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:px-1 group-data-[collapsible=icon]:shadow-none"
            >
              <WorkspaceAvatar name={active.name} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium tracking-[-0.014em] group-data-[collapsible=icon]:hidden">
                {active.name}
              </span>
              <CaretUpDown className="size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" />
            </button>
          )
        }
      />
      <DropdownMenuContent align="start" className="w-64 p-0">
        <div className="px-3 pt-3 pb-1.5 text-xs font-medium text-muted-foreground">
          Workspaces
        </div>
        <div className="px-1 pb-1">
          {workspaces.map((workspace) => (
            <DropdownMenuItem
              key={workspace.id}
              className="gap-2.5 px-2 py-2"
              onClick={() => onSelect(workspace.id)}
            >
              <WorkspaceAvatar name={workspace.name} className="size-8 rounded-full text-xs" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{workspace.name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {workspace.slug}
                </span>
              </div>
              {switchingId === workspace.id ? (
                <Spinner className="size-4" />
              ) : (
                workspace.id === activeWorkspaceId && (
                  <Check className="size-4 shrink-0 text-muted-foreground" />
                )
              )}
            </DropdownMenuItem>
          ))}
        </div>

        <DropdownMenuSeparator className="my-0" />

        <div className="p-1">
          <DropdownMenuItem
            className="gap-2.5 px-2 py-2"
            render={<Link href="/onboarding?new=1" />}
          >
            <Plus className="size-4" />
            New workspace
          </DropdownMenuItem>
          <DropdownMenuItem className="gap-2.5 px-2 py-2" render={<Link href="/team" />}>
            <Gear className="size-4" />
            Workspace settings
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
