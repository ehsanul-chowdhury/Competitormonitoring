import Link from "next/link"
import {
  ArrowRight,
  Browsers,
  Check,
  Scan,
  Newspaper,
  Target,
} from "@phosphor-icons/react/ssr"

import { cn, formatScanDue } from "@/lib/utils"
import { AddCompetitorCta } from "@/components/dashboard/add-competitor-cta"
import { Button } from "@/components/ui/button"

export type SetupState = {
  competitorAdded: boolean
  pagesTracked: boolean
  baselineComplete: boolean
  firstChangeDetected: boolean
  trackedPageCount: number
  nextScanAt: Date | null
}

type StepKey = "competitor" | "pages" | "baseline" | "brief"

type Step = {
  key: StepKey
  icon: typeof Target
  title: string
  done: boolean
  /** The resting line: what the step is, or what it turned into once done. */
  summary: string
  /** Takes over from the summary while the step is the one in progress,
   * where there is room to say something true about this workspace. */
  detail: string
}

/** Each step reads a live existence check from the database rather than a
 * stored flag, so the rail cannot drift from what the workspace holds:
 * delete every competitor and step one goes back to incomplete, correctly. */
function stepsFor(setup: SetupState): Step[] {
  const pages = `${setup.trackedPageCount} page${setup.trackedPageCount === 1 ? "" : "s"}`

  return [
    {
      key: "competitor",
      icon: Target,
      title: "Add a competitor",
      done: setup.competitorAdded,
      summary: setup.competitorAdded
        ? "Your first competitor is on the board."
        : "Point IntelFlock at a public website.",
      detail: "A name and a domain is all it takes. Everything follows from there.",
    },
    {
      key: "pages",
      icon: Browsers,
      title: "Choose the pages to watch",
      done: setup.pagesTracked,
      summary: setup.pagesTracked
        ? `${pages} under watch.`
        : "Pricing, product, changelog, wherever a real move shows up.",
      detail: "Pick them yourself, or let discovery suggest the obvious ones.",
    },
    {
      key: "baseline",
      icon: Scan,
      title: "Capture the baseline",
      done: setup.baselineComplete,
      summary: setup.baselineComplete
        ? "Captured. Every later scan is compared against it."
        : "The first scan is what every later scan gets measured against.",
      detail: `${pages} queued · first scan ${formatScanDue(setup.nextScanAt)}.`,
    },
    {
      key: "brief",
      icon: Newspaper,
      title: "Your first brief",
      done: setup.firstChangeDetected,
      summary: setup.firstChangeDetected
        ? "Briefs are landing in your feed."
        : "Arrives the moment a watched page actually moves.",
      detail: "Monitoring is live. Nothing left to do but let them move.",
    },
  ]
}

function StepMarker({
  icon: Icon,
  done,
  active,
}: {
  icon: typeof Target
  done: boolean
  active: boolean
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border bg-card transition-colors",
        done && "border-transparent bg-brand-subtle text-brand",
        active && "border-brand/40 text-brand ring-4 ring-brand/10",
        !done && !active && "border-border text-muted-foreground/60"
      )}
    >
      {done ? (
        <Check weight="bold" className="size-3.5" />
      ) : (
        <Icon className="size-3.5" weight={active ? "fill" : "regular"} />
      )}
    </span>
  )
}

/** Only the step in progress gets a control. Everything below it is still
 * blocked on this one, so offering an action there would be a dead end, and
 * the two worker-owned steps have no action to offer at all — they report. */
function StepAction({
  stepKey,
  workspaceId,
}: {
  stepKey: StepKey
  workspaceId: string
}) {
  if (stepKey === "competitor") {
    return <AddCompetitorCta workspaceId={workspaceId} />
  }

  if (stepKey === "pages") {
    return (
      <Button
        size="sm"
        variant="outline"
        className="mt-1 w-fit"
        nativeButton={false}
        render={<Link href="/competitors" />}
      >
        Pick pages to watch
        <ArrowRight />
      </Button>
    )
  }

  return (
    <span className="mt-1 inline-flex w-fit items-center gap-2 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
      <span className="relative flex size-1.5">
        <span className="absolute inline-flex size-full rounded-full bg-brand/60 motion-safe:animate-ping" />
        <span className="relative inline-flex size-1.5 rounded-full bg-brand" />
      </span>
      {stepKey === "baseline" ? "Scanner working" : "Monitoring live"}
    </span>
  )
}

export function SetupGuide({
  setup,
  workspaceId,
}: {
  setup: SetupState
  workspaceId: string
}) {
  const steps = stepsFor(setup)
  const doneCount = steps.filter((step) => step.done).length
  const activeIndex = steps.findIndex((step) => !step.done)

  return (
    <section className="flex flex-col rounded-2xl border border-border bg-card shadow-card">
      <header className="flex flex-col gap-3 border-b border-border p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] leading-4 font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Setup
            </span>
            <h2 className="text-base leading-6 font-semibold tracking-[-0.016em]">
              The path to your first brief
            </h2>
          </div>
          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
            {doneCount} of {steps.length}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Setup progress"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={doneCount}
          className="h-1 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-brand transition-[width] duration-500"
            style={{ width: `${(doneCount / steps.length) * 100}%` }}
          />
        </div>
      </header>

      <ol className="flex flex-col p-5">
        {steps.map((step, index) => {
          const active = index === activeIndex
          const last = index === steps.length - 1

          return (
            <li key={step.key} className={cn("relative flex gap-3.5", !last && "pb-5")}>
              {/* The rail is drawn per step rather than once down the list, so
                  the finished stretch can carry the brand colour and the rest
                  stays neutral — the progress bar's story told vertically. */}
              {!last && (
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-7 bottom-0 left-[13.5px] w-px",
                    step.done ? "bg-brand/30" : "bg-border"
                  )}
                />
              )}

              <StepMarker icon={step.icon} done={step.done} active={active} />

              <div className="flex min-w-0 flex-1 flex-col gap-1 pt-0.5 pb-0.5">
                <div className="flex items-center gap-2">
                  <h3
                    className={cn(
                      "text-sm leading-6 font-semibold tracking-[-0.014em]",
                      !step.done && !active && "text-muted-foreground"
                    )}
                  >
                    {step.title}
                  </h3>
                  {active && (
                    <span className="rounded-full bg-brand-subtle px-1.5 py-px text-[10px] leading-4 font-semibold tracking-[0.08em] text-brand uppercase">
                      Now
                    </span>
                  )}
                </div>
                <p className="text-[13px] leading-5 text-muted-foreground">
                  {active ? step.detail : step.summary}
                </p>
                {active && <StepAction stepKey={step.key} workspaceId={workspaceId} />}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
