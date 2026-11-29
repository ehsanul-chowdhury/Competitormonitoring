import { DeltaChip, type DeltaTone } from "@/components/dashboard/delta-chip"
import { cn } from "@/lib/utils"

export type OverviewStat = {
  label: string
  value: string
  icon: React.ComponentType<{ className?: string }>
  /** Tints the header band. Only the stat that can demand work gets one, so
   * the colour means "this one asks something of you". */
  accent?: "neutral" | "alert"
  delta?: { value: number; tone?: DeltaTone; suffix?: string }
  /** Sits opposite the delta: what the comparison is against, or a target. */
  caption?: string
}

/** Three cards, each split into a labelled band and the figure it holds. The
 * band carries the name and the icon so the number below it has the card to
 * itself and the row stays scannable at a glance. */
export function StatCards({ stats }: { stats: OverviewStat[] }) {
  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card"
        >
          <header
            className={cn(
              "flex items-center gap-2 border-b border-border px-4 py-2.5",
              stat.accent === "alert"
                ? "bg-amber-50 dark:bg-amber-500/10"
                : "bg-muted/35"
            )}
          >
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-md",
                stat.accent === "alert"
                  ? "bg-amber-200/70 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200"
                  : "bg-card text-muted-foreground ring-1 ring-border"
              )}
            >
              <stat.icon className="size-3.5" />
            </span>
            <span className="truncate text-[13px] leading-5 font-medium">
              {stat.label}
            </span>
          </header>

          <div className="flex flex-1 flex-col gap-3 px-4 pt-3.5 pb-4">
            <p className="text-[2rem] leading-9 font-semibold tracking-[-0.03em] tabular-nums">
              {stat.value}
            </p>

            <footer className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              {stat.delta ? (
                <DeltaChip
                  value={stat.delta.value}
                  tone={stat.delta.tone}
                  suffix={stat.delta.suffix}
                  badge
                />
              ) : (
                <span />
              )}
              {stat.caption && (
                <span className="text-xs text-muted-foreground">{stat.caption}</span>
              )}
            </footer>
          </div>
        </div>
      ))}
    </section>
  )
}
