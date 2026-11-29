"use client"

import { useState } from "react"

import { cn, avatarToneForName } from "@/lib/utils"

export function CompetitorLogo({
  name,
  domain,
  className,
}: {
  name: string
  domain: string
  className?: string
}) {
  const [imageFailed, setImageFailed] = useState(false)

  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden rounded-xl p-4",
        avatarToneForName(name),
        className
      )}
    >
      {!imageFailed && (
        // eslint-disable-next-line @next/next/no-img-element -- unsized screenshot proxied from a third-party API; next/image can't optimize it.
        <img
          // Our own route rather than the screenshot API directly: it fetches
          // a given domain once and serves the stored copy from then on, so a
          // page of cards costs no upstream requests after the first view.
          src={`/api/competitor-shot/${encodeURIComponent(domain)}`}
          alt={`${name} homepage screenshot`}
          loading="lazy"
          className="absolute inset-0 size-full object-cover object-top"
          onError={() => setImageFailed(true)}
        />
      )}
      {/* The tone class already carries matching ink, so the fallback wordmark
          inherits it rather than assuming a dark tile behind white text. It
          wraps rather than truncating: the tile is narrower than most names
          are long, and half a name reads as a glitch where two lines don't. */}
      {imageFailed && (
        <span className="text-center text-xl leading-tight font-bold break-words">
          {name}
        </span>
      )}
    </div>
  )
}
