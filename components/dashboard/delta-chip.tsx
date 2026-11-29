import { ArrowDown, ArrowUp, Minus } from "@phosphor-icons/react/ssr"

import { cn } from "@/lib/utils"

/** Whether a rise is good news depends entirely on what is being counted, so
 * the caller says. "watch" means up is the direction worth noticing (urgent
 * changes); "plain" means the number moved and nothing is implied by it. */
export type DeltaTone = "plain" | "watch"

const BADGE_STYLES: Record<DeltaTone, { up: string; down: string }> = {
  plain: {
    up: "bg-muted text-muted-foreground",
    down: "bg-muted text-muted-foreground",
  },
  watch: {
    up: "bg-red-600 text-white dark:bg-red-500",
    down: "bg-emerald-600 text-white dark:bg-emerald-500",
  },
}

/** The arrow and the signed number both carry the direction, so the colour is
 * never the only thing saying which way it went. `badge` puts the arrow in a
 * filled disc, which is how the dense rows mark a change worth a second look. */
export function DeltaChip({
  value,
  tone = "plain",
  suffix,
  badge = false,
  className,
}: {
  value: number
  tone?: DeltaTone
  suffix?: string
  badge?: boolean
  className?: string
}) {
  if (value === 0) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground tabular-nums",
          className
        )}
      >
        <Minus weight="bold" className="size-3" aria-hidden />
        No change
      </span>
    )
  }

  const up = value > 0
  const Icon = up ? ArrowUp : ArrowDown
  const label = `${up ? "+" : "−"}${Math.abs(value)}${suffix ?? ""}`

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium tabular-nums",
        className
      )}
    >
      {badge ? (
        <span
          aria-hidden
          className={cn(
            "flex size-4 shrink-0 items-center justify-center rounded-full",
            up ? BADGE_STYLES[tone].up : BADGE_STYLES[tone].down
          )}
        >
          <Icon weight="bold" className="size-2.5" />
        </span>
      ) : (
        <Icon
          weight="bold"
          aria-hidden
          className={cn(
            "size-3",
            tone === "watch"
              ? up
                ? "text-red-700 dark:text-red-300"
                : "text-emerald-700 dark:text-emerald-300"
              : "text-muted-foreground"
          )}
        />
      )}
      <span
        className={
          tone === "watch"
            ? up
              ? "text-red-700 dark:text-red-300"
              : "text-emerald-700 dark:text-emerald-300"
            : "text-muted-foreground"
        }
      >
        {label}
      </span>
    </span>
  )
}
