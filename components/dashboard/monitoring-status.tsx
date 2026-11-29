import Link from "next/link"
import { ArrowRight } from "@phosphor-icons/react/ssr"

import { formatScanDue } from "@/lib/utils"

/** Replaces the setup rail once the user has done their part. Both remaining
 * steps belong to the scanner, so this reports rather than instructs. */
export function MonitoringStatus({
  baselineComplete,
  trackedPageCount,
  nextScanAt,
}: {
  baselineComplete: boolean
  trackedPageCount: number
  nextScanAt: Date | null
}) {
  const pages = `${trackedPageCount} page${trackedPageCount === 1 ? "" : "s"}`
  const nextScan = formatScanDue(nextScanAt)

  return (
    <section className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-border bg-card px-5 py-4 shadow-card">
      <span aria-hidden className="relative flex size-2 shrink-0">
        <span className="absolute inline-flex size-full rounded-full bg-brand/60 motion-safe:animate-ping" />
        <span className="relative inline-flex size-2 rounded-full bg-brand" />
      </span>

      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm leading-5 font-semibold tracking-[-0.014em]">
          {baselineComplete ? "Monitoring live" : "Capturing the baseline"}
        </span>
        <span className="text-[13px] leading-5 text-muted-foreground">
          {baselineComplete
            ? `${pages} under watch. Nothing has moved yet, next check ${nextScan}.`
            : `${pages} queued. The first scan is ${nextScan}, and every later one is measured against it.`}
        </span>
      </div>

      <Link
        href="/competitors"
        className="group ml-auto inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-brand hover:underline"
      >
        Manage pages
        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </section>
  )
}
