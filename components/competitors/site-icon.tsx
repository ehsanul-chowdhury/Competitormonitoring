"use client"

import { useState } from "react"
import { Globe } from "@phosphor-icons/react/ssr"

import { getFaviconUrl } from "@/lib/screenshot"
import { cn } from "@/lib/utils"

/** A competitor's favicon in a tile, for lists where a full homepage
 * screenshot would be too heavy. Falls back to a globe whenever the site has
 * no icon we can reach, which is common enough to be a normal state. */
export function SiteIcon({
  domain,
  name,
  className,
}: {
  domain: string
  name?: string
  className?: string
}) {
  const [imageFailed, setImageFailed] = useState(false)

  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-card",
        className
      )}
    >
      {imageFailed ? (
        <Globe className="size-4 text-muted-foreground" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- external, unsized favicon from a third-party service; next/image can't optimize it.
        <img
          src={getFaviconUrl(domain)}
          alt={name ? `${name} logo` : ""}
          width={20}
          height={20}
          referrerPolicy="no-referrer"
          className="size-5 object-contain"
          onError={() => setImageFailed(true)}
        />
      )}
    </span>
  )
}
