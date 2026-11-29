"use client"

import { ArrowRight, Plus, Target } from "@phosphor-icons/react/ssr"

import { AddCompetitorDialog } from "@/components/competitors/add-competitor-dialog"
import { Button } from "@/components/ui/button"

/** Both triggers are built on the client side of the boundary. Handing the
 * dialog an element that was rendered on the server leaves Base UI merging
 * props into a tree React has already flattened, and the server and client
 * passes end up disagreeing about the element's own attributes. */
export function AddCompetitorCta({ workspaceId }: { workspaceId: string }) {
  return (
    <AddCompetitorDialog
      workspaceId={workspaceId}
      trigger={
        <Button size="sm" className="mt-1 w-fit">
          <Plus />
          Add competitor
        </Button>
      }
    />
  )
}

/** The page header's primary control. Same dialog, sized for a toolbar rather
 * than for the middle of a checklist step. */
export function AddCompetitorButton({ workspaceId }: { workspaceId: string }) {
  return (
    <AddCompetitorDialog
      workspaceId={workspaceId}
      trigger={
        <Button size="lg">
          <Plus weight="bold" />
          Add competitor
        </Button>
      }
    />
  )
}

/** The wide card at the head of the quick-action grid. It spans both columns,
 * which both marks it as the primary action and leaves the four cards under
 * it a clean 2×2 — a five-card grid otherwise ends on a hole. */
export function AddCompetitorCard({ workspaceId }: { workspaceId: string }) {
  return (
    <AddCompetitorDialog
      workspaceId={workspaceId}
      trigger={
        <button
          type="button"
          className="group col-span-full flex items-center gap-4 rounded-2xl border border-border bg-card shadow-card p-5 text-left transition-all hover:border-brand/40 hover:shadow-card-hover focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-subtle text-brand">
            <Target className="size-5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[15px] leading-5 font-semibold tracking-[-0.014em]">
              Add a competitor
            </span>
            <span className="text-sm leading-5 text-muted-foreground">
              Monitor a public website and track what changes.
            </span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </button>
      }
    />
  )
}
