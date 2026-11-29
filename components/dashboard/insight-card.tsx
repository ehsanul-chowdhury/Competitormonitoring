import Link from "next/link"
import { ArrowRight, Lightbulb } from "@phosphor-icons/react/ssr"

import { AskAssistantButton } from "@/components/dashboard/ask-assistant-button"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export type InsightFigure = {
  value: string
  caption: string
  icon: React.ComponentType<{ className?: string }>
}

export type Insight = {
  /** The badge in the corner: what kind of reading this is. */
  tag: string
  headline: string
  figures: InsightFigure[]
}

/** The week read back as a sentence. Everything in it is counted from the
 * change log rather than written by the model, so the card can sit next to the
 * charts without the two disagreeing. */
export function InsightCard({ insight }: { insight: Insight }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-card">
      <header className="flex items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[15px] leading-6 font-semibold tracking-[-0.016em]">
          <span className="surface-hero flex size-6 shrink-0 items-center justify-center rounded-md text-white">
            <Lightbulb weight="fill" className="size-3.5" />
          </span>
          What IntelFlock noticed
        </h2>
        <Badge className="shrink-0 gap-1 bg-brand-subtle text-brand">
          <Lightbulb weight="fill" className="size-3" />
          {insight.tag}
        </Badge>
      </header>

      <p className="text-[15px] leading-6 text-pretty">{insight.headline}</p>

      {insight.figures.length > 0 && (
        <dl className="grid gap-2 sm:grid-cols-3">
          {insight.figures.map((figure) => (
            <div
              key={figure.caption}
              className="flex flex-col gap-1.5 rounded-xl border border-border bg-muted/30 p-3"
            >
              <figure.icon className="size-3.5 text-muted-foreground" aria-hidden />
              <dt className="order-3 text-[11px] leading-4 text-muted-foreground">
                {figure.caption}
              </dt>
              <dd className="order-2 truncate text-[15px] leading-5 font-semibold tracking-[-0.014em] tabular-nums">
                {figure.value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <footer className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link href="/notifications" />}
        >
          View details
          <ArrowRight />
        </Button>
        <AskAssistantButton />
      </footer>
    </section>
  )
}
