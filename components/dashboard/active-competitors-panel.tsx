import Link from "next/link"
import { ArrowRight } from "@phosphor-icons/react/ssr"

type ActiveCompetitor = { id: string; name: string; changeCount: number }

/** Ranking is the point, so each row carries a bar scaled against the busiest
 * competitor rather than an absolute count nobody can calibrate. */
export function ActiveCompetitorsPanel({
  competitors,
}: {
  competitors: ActiveCompetitor[]
}) {
  const busiest = Math.max(...competitors.map((c) => c.changeCount), 1)

  return (
    <section className="flex flex-col rounded-2xl border border-border bg-card shadow-card">
      <header className="flex flex-col gap-0.5 p-5 pb-3">
        <span className="text-[11px] leading-4 font-semibold tracking-[0.12em] text-muted-foreground uppercase">
          Most active
        </span>
        <span className="text-xs text-muted-foreground">
          Changes in the last 30 days
        </span>
      </header>

      {competitors.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-muted-foreground">
          No activity in the last 30 days.
        </p>
      ) : (
        <ul className="flex flex-col">
          {competitors.map((competitor) => (
            <li key={competitor.id}>
              <Link
                href={`/competitors/${competitor.id}`}
                className="flex flex-col gap-1.5 px-5 py-2.5 transition-colors hover:bg-muted/50"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm">{competitor.name}</span>
                  <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                    {competitor.changeCount}
                  </span>
                </div>
                <span
                  aria-hidden
                  className="h-1 w-full overflow-hidden rounded-full bg-muted"
                >
                  <span
                    className="block h-full rounded-full bg-brand/70"
                    style={{ width: `${(competitor.changeCount / busiest) * 100}%` }}
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Link
        href="/competitors"
        className="group mt-2 flex items-center justify-between gap-2 border-t border-border px-5 py-3 text-sm font-medium transition-colors hover:bg-muted/50"
      >
        All competitors
        <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </Link>
    </section>
  )
}
