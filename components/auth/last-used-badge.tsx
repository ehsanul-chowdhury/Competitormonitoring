/** Sits on the top edge of the button it marks, overlapping the border the
 * way a tab does, so it reads as attached to that control rather than as
 * loose text floating above it. */
export function LastUsedBadge({ show }: { show: boolean }) {
  if (!show) return null

  return (
    <span className="pointer-events-none absolute -top-1.5 right-3 z-10 rounded-full bg-brand px-2 py-px text-[10px] leading-[15px] font-semibold tracking-[-0.014em] text-brand-foreground shadow-sm">
      Last used
    </span>
  )
}
