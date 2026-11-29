import { Broadcast } from "@phosphor-icons/react/ssr"

import { cn } from "@/lib/utils"

/** The IntelFlock mark: Phosphor's `Broadcast` — a signal radiating from a
 * fixed point, standing in for "something is being watched."
 *
 * An off-the-shelf open-source glyph (Phosphor Icons, MIT) rather than a
 * bespoke drawing, so the mark is the same family as every other icon in the
 * interface and there is one less hand-tuned SVG to keep in step. Rendered on
 * `currentColor`, so it drops into any surface — light, dark, or the auth
 * panel's permanently dark background — without a separate variant.
 *
 * `app/icon.svg` and `app/apple-icon.tsx` carry the same glyph at the same
 * weight; change all three together. */
export function LogoMark({ className }: { className?: string }) {
  return <Broadcast weight="fill" className={className} aria-hidden="true" />
}

export function LogoWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <LogoMark className="size-5" />
      IntelFlock
    </span>
  )
}
