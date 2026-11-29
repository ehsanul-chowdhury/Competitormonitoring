import { CalendarBlank } from "@phosphor-icons/react/ssr"

import { cn } from "@/lib/utils"

import type { ChangePriority } from "@prisma/client"

export type DailyDatum = { date: string } & Record<ChangePriority, number>

/** Priority is ordered, not four separate identities, so it takes one hue
 * stepped by lightness: the darker a dot sits in light mode, the louder the
 * change. Listed quietest first because that is the order they stack. */
const PRIORITY_STEPS = [
  { key: "low", label: "Low", dot: "bg-prio-low" },
  { key: "medium", label: "Medium", dot: "bg-prio-medium" },
  { key: "high", label: "High", dot: "bg-prio-high" },
  { key: "critical", label: "Critical", dot: "bg-prio-critical" },
] as const

const COLUMNS = 4
const MIN_ROWS = 5
const MAX_ROWS = 11

const dayFormatter = new Intl.DateTimeFormat("en", { weekday: "short" })
const dateFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" })

function dotsFor(day: DailyDatum, slots: number, perDot: number) {
  const field: (typeof PRIORITY_STEPS)[number]["dot"][] = new Array(slots).fill("")

  // Filled from the end of the field, which is its bottom row, so a column
  // grows upward the way a reader expects a quantity to.
  let cursor = slots - 1
  for (const step of PRIORITY_STEPS) {
    const dots = Math.round(day[step.key] / perDot)
    for (let n = 0; n < dots && cursor >= 0; n += 1) {
      field[cursor] = step.dot
      cursor -= 1
    }
  }
  return field
}

export function DailyDots({
  days,
  className,
}: {
  days: DailyDatum[]
  className?: string
}) {
  const totals = days.map(
    (day) => day.low + day.medium + day.high + day.critical
  )
  const total = totals.reduce((sum, value) => sum + value, 0)
  const busiest = Math.max(...totals, 0)
  const busiestIndex = totals.indexOf(busiest)
  const average = total / Math.max(days.length, 1)

  const perDot = Math.max(1, Math.ceil(busiest / (MAX_ROWS * COLUMNS)))
  const rows = Math.min(
    MAX_ROWS,
    Math.max(MIN_ROWS, Math.ceil(busiest / perDot / COLUMNS))
  )
  const slots = rows * COLUMNS

  return (
    <section
      className={cn(
        "flex flex-col rounded-2xl border border-border bg-card shadow-card",
        className
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 p-5 pb-4">
        <h2 className="flex items-center gap-2 text-[15px] leading-5 font-semibold tracking-[-0.016em]">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <CalendarBlank className="size-3.5" />
          </span>
          Changes by day
        </h2>
        <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {PRIORITY_STEPS.map((step) => (
            <li
              key={step.key}
              className="flex items-center gap-1.5 text-[11px] text-muted-foreground"
            >
              <span aria-hidden className={`size-1.5 rounded-full ${step.dot}`} />
              {step.label}
            </li>
          ))}
        </ul>
      </header>

      <div className="flex flex-1 flex-col gap-4 px-5 pb-5">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-[1.75rem] leading-8 font-semibold tracking-[-0.03em] tabular-nums">
            {average < 10 ? average.toFixed(1) : Math.round(average)}
          </span>
          <span className="text-[13px] leading-5 text-muted-foreground">
            a day on average
            {busiest > 0
              ? `, ${busiest} on ${dayFormatter.format(new Date(days[busiestIndex].date))}. Each dot is ${perDot === 1 ? "1 change" : `${perDot} changes`}.`
              : " over the last 7 days."}
          </span>
        </p>

        <ul className="mt-auto grid grid-cols-7 gap-2">
          {days.map((day, index) => {
            const when = new Date(day.date)
            const label = `${dateFormatter.format(when)}: ${totals[index]} ${totals[index] === 1 ? "change" : "changes"}`
            return (
              <li key={day.date} className="flex flex-col items-center gap-2">
                <span
                  role="img"
                  className="grid w-fit grid-cols-4 gap-[3px]"
                  title={label}
                  aria-label={label}
                >
                  {dotsFor(day, slots, perDot).map((dot, slot) => (
                    <span
                      key={slot}
                      aria-hidden
                      className={`size-2.5 rounded-full ${dot || "bg-cat-empty"}`}
                    />
                  ))}
                </span>
                <span className="text-[11px] leading-4 text-muted-foreground">
                  {dayFormatter.format(when)}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
