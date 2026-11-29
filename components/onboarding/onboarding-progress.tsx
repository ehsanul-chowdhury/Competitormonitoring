import { cn } from "@/lib/utils"

/** Segmented rather than a single filling bar: four discrete marks tell you
 * how many steps are left, which a percentage never does. */
export function OnboardingProgress({
  current,
  total,
}: {
  current: number
  total: number
}) {
  return (
    <ol className="flex items-center gap-2" aria-label={`Step ${current} of ${total}`}>
      {Array.from({ length: total }, (_, index) => (
        <li
          key={index}
          aria-current={index + 1 === current ? "step" : undefined}
          className={cn(
            "h-1 flex-1 rounded-full transition-colors",
            index < current ? "bg-brand" : "bg-muted"
          )}
        />
      ))}
    </ol>
  )
}
