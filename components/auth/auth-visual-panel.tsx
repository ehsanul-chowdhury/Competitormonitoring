/** The brand half: artwork, one statement, one line under it.
 *
 * A mesh of soft radials in the same blue-to-black range the sidebar's logo
 * tile uses: a bright blue through the top, deeper navy down the right,
 * near-black at the foot so the type has its own ground. Earlier layers paint
 * over later ones, so the scrim is listed first and the pale wash last.
 * Gradients this soft band badly on their own, which is what the grain pass
 * over the top is for. */
const PANEL_ARTWORK = [
  "linear-gradient(to top, rgba(7,10,20,0.96) 0%, rgba(7,10,20,0.82) 18%, rgba(7,10,20,0.45) 36%, rgba(7,10,20,0) 60%)",
  "radial-gradient(78% 62% at 96% 58%, rgba(23,56,145,0.95) 0%, rgba(23,56,145,0) 66%)",
  "radial-gradient(62% 52% at 80% 6%, rgba(96,165,250,0.95) 0%, rgba(96,165,250,0) 62%)",
  "radial-gradient(58% 54% at 24% 30%, rgba(37,99,235,0.92) 0%, rgba(37,99,235,0) 60%)",
  "radial-gradient(70% 55% at 4% 0%, rgba(191,214,250,0.80) 0%, rgba(191,214,250,0) 56%)",
].join(", ")

const PANEL_GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"

export function AuthVisualPanel() {
  return (
    <div
      className="relative hidden overflow-hidden bg-[#16254F] lg:flex lg:flex-col lg:justify-end"
      style={{ backgroundImage: PANEL_ARTWORK }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.32] mix-blend-overlay"
        style={{ backgroundImage: PANEL_GRAIN }}
      />

      {/* The type sits at the foot of the panel, so the wash above it is left
       * to read as artwork rather than as a backdrop for a headline. */}
      <div className="relative z-10 p-12 pb-14 xl:p-16 xl:pb-20">
        <h2 className="max-w-[22ch] text-[clamp(2.25rem,3.6vw,3.125rem)] leading-[1.12] font-bold tracking-[-0.03em] text-balance text-white">
          Know what competitors changed, before customers do.
        </h2>
        <p className="mt-7 max-w-[44ch] text-[clamp(1rem,1.45vw,1.1875rem)] leading-[1.55] tracking-[-0.012em] text-white/70">
          Automatic page monitoring and written change briefings that tell your
          team what moved and what to do about it.
        </p>
      </div>
    </div>
  )
}
