/** Geometry and type scale for the auth screens, measured off the reference
 * implementation rather than estimated. Login, signup and the code dialog
 * all pull from here so they stay one screen with different contents instead
 * of drifting apart the first time one of them is edited.
 *
 * The odd radii (7.6 / 11.6px) and letter-spacings are the reference's own
 * computed values, kept literal so the match holds at a glance. */

export const AUTH_FORM_WIDTH = "max-w-[448px]"

/** 40px tall, white, with a hairline border and a 1px shadow. The fill
 * matters: on the tinted page a muted field dissolves into the background. */
export const AUTH_INPUT_CLASSNAME =
  "h-10 rounded-xl border border-border bg-card px-3 py-1.5 text-sm font-normal tracking-[-0.025em] shadow-[0_1px_2px_rgba(0,0,0,0.06)] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:bg-background md:text-sm"

export const AUTH_SUBMIT_CLASSNAME =
  "h-10 w-full rounded-xl px-3.5 py-1.5 text-sm font-medium tracking-[-0.025em] shadow-[0_1px_2px_rgba(0,0,0,0.14)]"

/** AUTH_INPUT_CLASSNAME for a box that grows: same fill, border and shadow,
 * with vertical padding standing in for the fixed height. */
export const AUTH_TEXTAREA_CLASSNAME =
  "rounded-xl border border-border bg-card px-3 py-2 text-sm font-normal tracking-[-0.025em] shadow-[0_1px_2px_rgba(0,0,0,0.06)] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:bg-background md:text-sm"

/** The submit treatment at its natural width, for the step actions that end a
 * row rather than span the form. */
export const AUTH_ACTION_CLASSNAME =
  "h-10 rounded-xl px-3.5 py-1.5 text-sm font-medium tracking-[-0.025em] shadow-[0_1px_2px_rgba(0,0,0,0.14)]"

/** The way back out of a step: same height as the primary action so the row
 * keeps one baseline, quiet enough that it never competes with it. */
export const AUTH_SECONDARY_ACTION_CLASSNAME =
  "h-10 rounded-xl px-3 text-sm font-medium tracking-[-0.025em] text-muted-foreground hover:text-foreground"

export const AUTH_OAUTH_CLASSNAME =
  "h-10 w-full rounded-xl border-border bg-card px-3.5 py-1.5 text-sm font-medium tracking-[-0.025em] shadow-[0_1px_2px_rgba(0,0,0,0.06)] hover:border-brand/40 hover:bg-card"

export const AUTH_HEADING_CLASSNAME =
  "text-2xl leading-8 font-medium tracking-[-0.025em]"

export const AUTH_SUBLINE_CLASSNAME =
  "text-sm leading-5 font-medium tracking-[-0.025em] text-muted-foreground"

export const AUTH_LINK_CLASSNAME =
  "font-medium !text-brand underline underline-offset-2 transition-colors hover:!text-brand/80"

/** The quiet centered links under the primary button. Deliberately a step
 * smaller than the form text: they are escape hatches, not the main path. */
export const AUTH_TEXT_ACTION_CLASSNAME =
  "mx-auto block w-fit text-xs leading-4 font-medium tracking-[-0.224px] text-muted-foreground transition-colors hover:text-foreground"

export const AUTH_TERMS_CLASSNAME =
  "pt-2 text-center text-[11px] leading-[1.5] font-medium tracking-[-0.224px] text-muted-foreground/70"
