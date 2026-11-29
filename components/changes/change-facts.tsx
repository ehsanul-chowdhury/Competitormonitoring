import { ArrowRight, Minus, Plus, Tag } from "@phosphor-icons/react/ssr"

import { cn } from "@/lib/utils"
import type { ExtractedFacts, FeatureFact, PricingFact } from "@/lib/change-facts"

/** A competitor cutting a price is pressure on us and a rise is relief, so the
 * arrow carries that reading rather than the plain up-is-good of a metric. */
const PRICE_TONE: Record<PricingFact["direction"], string> = {
  decrease: "text-amber-600 dark:text-amber-400",
  increase: "text-emerald-600 dark:text-emerald-400",
  new: "text-foreground",
  removed: "text-muted-foreground",
  changed: "text-foreground",
}

const FEATURE_TONE: Record<FeatureFact["action"], string> = {
  added: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-400",
  removed: "bg-red-500/10 text-red-700 ring-red-500/20 dark:text-red-400",
  changed: "bg-muted text-muted-foreground ring-border",
}

function FeatureIcon({ action }: { action: FeatureFact["action"] }) {
  if (action === "added") return <Plus weight="bold" className="size-3 shrink-0" />
  if (action === "removed") return <Minus weight="bold" className="size-3 shrink-0" />
  return <ArrowRight weight="bold" className="size-3 shrink-0" />
}

function PriceMove({ fact }: { fact: PricingFact }) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
      <span className="font-medium">{fact.plan}</span>
      {/* A withdrawn or brand-new plan has only one side, so the arrow is
          dropped rather than pointing at an empty value. */}
      {fact.previous && fact.current ? (
        <span className="inline-flex items-baseline gap-1.5">
          <span className="text-muted-foreground line-through">{fact.previous}</span>
          <ArrowRight className="size-3 shrink-0 self-center text-muted-foreground" />
          <span className={cn("font-semibold tabular-nums", PRICE_TONE[fact.direction])}>
            {fact.current}
          </span>
        </span>
      ) : (
        <span className={cn("font-semibold tabular-nums", PRICE_TONE[fact.direction])}>
          {fact.current ?? fact.previous}
        </span>
      )}
      {(fact.direction === "new" || fact.direction === "removed") && (
        <span className="text-xs text-muted-foreground">{fact.direction}</span>
      )}
    </li>
  )
}

/** The three things the product exists to catch, shown above the prose so a
 * price move is readable without parsing a sentence for it. */
export function ChangeFacts({ facts }: { facts: ExtractedFacts }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-muted/40 p-4 ring-1 ring-border/60">
      {facts.pricing.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Pricing
          </h4>
          <ul className="flex flex-col gap-1">
            {facts.pricing.map((fact) => (
              <PriceMove key={`${fact.plan}-${fact.current ?? fact.previous}`} fact={fact} />
            ))}
          </ul>
        </div>
      )}

      {facts.features.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Features
          </h4>
          <ul className="flex flex-wrap gap-1.5">
            {facts.features.map((fact) => (
              <li
                key={`${fact.action}-${fact.name}`}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs ring-1 ring-inset",
                  FEATURE_TONE[fact.action]
                )}
              >
                <FeatureIcon action={fact.action} />
                {fact.name}
              </li>
            ))}
          </ul>
        </div>
      )}

      {facts.offers.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Offers
          </h4>
          <ul className="flex flex-col gap-1">
            {facts.offers.map((fact) => (
              <li key={fact.headline} className="flex items-start gap-2 text-sm">
                <Tag className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                <span>
                  {fact.headline}
                  {fact.detail && (
                    <span className="text-muted-foreground"> — {fact.detail}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
