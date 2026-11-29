import { NextResponse } from "next/server"

import { prisma } from "@/lib/db"
import { getCurrentWorkspace } from "@/lib/workspace"
import { getCompetitorShot, isCacheableDomain } from "@/lib/competitor-shot"

const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 })

/** The stored copy is shared by every workspace tracking the same domain, but
 * who may ask for it is not, so this stays out of shared caches. Within the
 * hour the browser reuses it without asking, which is what keeps a page of
 * cards from costing a session lookup and a query per cover on every view;
 * after that the ETag settles it without resending the bytes. The server
 * only re-shoots weekly, so an hour of staleness is invisible. */
const CACHE_CONTROL = "private, max-age=3600, stale-while-revalidate=604800"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ domain: string }> }
) {
  const { domain } = await params
  const normalized = decodeURIComponent(domain).toLowerCase()

  if (!isCacheableDomain(normalized)) return notFound()

  const workspace = await getCurrentWorkspace()
  if (!workspace) return notFound()

  // Fetching a screenshot spends part of a daily quota, so the endpoint only
  // renders domains this workspace tracks. Scoped the same way every other
  // competitor read is: tracking a domain in one workspace is not a reason to
  // be able to spend the quota from another.
  const tracked = await prisma.competitor.findFirst({
    where: { domain: normalized, workspaceId: workspace.id },
    select: { id: true },
  })
  if (!tracked) return notFound()

  const shot = await getCompetitorShot(normalized)
  if (!shot) {
    // The card renders its wordmark on error, so a miss is a 404 rather than
    // a placeholder image. Nothing is cached: the next view should retry once
    // the backoff has passed.
    return new NextResponse(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    })
  }

  // A revisit re-requests the image but almost never needs the bytes again,
  // and the tag changes the moment a background refresh replaces them.
  if (request.headers.get("if-none-match") === shot.etag) {
    return new NextResponse(null, {
      status: 304,
      headers: { ETag: shot.etag, "Cache-Control": CACHE_CONTROL },
    })
  }

  return new NextResponse(new Uint8Array(shot.bytes), {
    headers: {
      "Content-Type": "image/webp",
      ETag: shot.etag,
      "Cache-Control": CACHE_CONTROL,
      // Third-party bytes served from our own origin, so the same hardening
      // the avatar route uses applies here: no sniffing, nothing executable,
      // never treated as a download.
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Disposition": "inline",
    },
  })
}
