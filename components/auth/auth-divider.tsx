/** The OR rule. The label needs the page's own background, not the card
 * white that the shared field separator assumes, or it reads as a pale chip
 * sitting on top of the line instead of a gap punched through it. */
export function AuthDivider({ label = "OR" }: { label?: string }) {
  return (
    <div className="relative h-4" role="separator">
      <span className="absolute inset-x-0 top-1/2 border-t border-border" />
      <span className="relative mx-auto block w-fit bg-[var(--auth-surface)] px-2 text-xs leading-4 tracking-[-0.025em] text-muted-foreground">
        {label}
      </span>
    </div>
  )
}
