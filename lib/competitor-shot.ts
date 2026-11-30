import "server-only"
import { createHash } from "node:crypto"
import { mkdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises"
import { join } from "node:path"
import sharp from "sharp"

import { detectImageKind } from "@/lib/avatar-storage"
import { getScreenshotUrl } from "@/lib/screenshot"

const SHOT_DIR = process.env.COMPETITOR_SHOT_DIR ?? "./storage/competitor-shots"

/** microlink's keyless tier bills a daily quota, so pointing every card's
 * <img> straight at it spent one request per competitor per page view. Seven
 * cards meant seven requests a refresh, fired at once, and whichever lost the
 * race came back 429 — which is why covers used to appear at random. A given
 * domain's screenshot only has to be fetched once; after that it is bytes on
 * disk and costs nothing. */

/** Upstream renders a 2560x1600 page, and the card showing it is 160px wide
 * and only ever displays the top of it. Storing what arrives meant serving a
 * few megabytes to fill a thumbnail — one site's homepage was 2.7MB on its
 * own. Cropping to the visible region at 3x and re-encoding takes the whole
 * cache from ~4MB to ~150KB without a visible difference in the tile. */
const SHOT_WIDTH = 480
const SHOT_HEIGHT = 520
const SHOT_QUALITY = 80

/** Generous next to a homepage PNG, and the ceiling only has to stop a
 * pathological download — the stored copy is an order of magnitude smaller. */
const MAX_DOWNLOAD_BYTES = 8 * 1024 * 1024

/** A competitor's homepage is worth re-shooting, just not often: the feed is
 * what tracks their changes, and this is the card's thumbnail. A stale copy
 * is served immediately and replaced in the background, so a refresh never
 * costs the viewer a wait. */
const REFRESH_AFTER_MS = 7 * 24 * 60 * 60 * 1000

/** Upstream renders take a few seconds each, and firing them all at once is
 * the burst that got us rate-limited in the first place. Two at a time keeps
 * a cold page filling in steadily without tripping the limiter. */
const MAX_CONCURRENT_FETCHES = 2

/** Once the daily quota is gone every further request fails the same way, so
 * a domain that just failed is left alone for a while rather than retried on
 * each render. The cards fall back to their wordmark in the meantime. */
const RETRY_AFTER_FAILURE_MS = 30 * 60 * 1000

export type CompetitorShot = { bytes: Buffer; etag: string }

const inFlight = new Map<string, Promise<Buffer | null>>()
const failedAt = new Map<string, number>()
let activeFetches = 0
const waiting: (() => void)[] = []

/** Hostnames only: no scheme, no path, no port, no bare IP. The value reaches
 * us from the URL, and this is what keeps it from naming anything but a real
 * site — it is also the character set that makes it safe as a filename. */
const DOMAIN_PATTERN = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/

export function isCacheableDomain(domain: string): boolean {
  if (domain.length > 253) return false
  if (!DOMAIN_PATTERN.test(domain)) return false
  // A final all-numeric label means this is an IPv4 address, not a hostname.
  return !/^\d+$/.test(domain.split(".").pop() ?? "")
}

const storedPath = (domain: string) => join(SHOT_DIR, `${domain}.webp`)

/** Screenshots were first cached as the raw upstream PNG. Those files are
 * still perfectly good input, so they are re-encoded in place on first read
 * rather than re-fetched — a migration that spends no quota. */
const legacyPath = (domain: string) => join(SHOT_DIR, `${domain}.png`)

function etagFor(bytes: Buffer) {
  return `"${createHash("sha1").update(bytes).digest("base64url")}"`
}

async function encode(input: Uint8Array): Promise<Buffer> {
  return sharp(input)
    .resize({ width: SHOT_WIDTH, height: SHOT_HEIGHT, fit: "cover", position: "top" })
    .webp({ quality: SHOT_QUALITY })
    .toBuffer()
}

/** Written to a temporary name and moved into place so a reader mid-write
 * never picks up a half-finished file. */
async function store(domain: string, bytes: Buffer) {
  await mkdir(SHOT_DIR, { recursive: true })
  const target = storedPath(domain)
  const temp = `${target}.${process.pid}.tmp`
  await writeFile(temp, bytes)
  await rename(temp, target)
}

async function readStored(domain: string) {
  try {
    const path = storedPath(domain)
    const [bytes, meta] = await Promise.all([readFile(path), stat(path)])
    return { bytes, mtimeMs: meta.mtimeMs }
  } catch {
    return null
  }
}

async function adoptLegacy(domain: string) {
  let raw: Buffer
  try {
    raw = await readFile(legacyPath(domain))
  } catch {
    return null
  }

  try {
    const bytes = await encode(raw)
    await store(domain, bytes)
    await unlink(legacyPath(domain)).catch(() => {})
    return bytes
  } catch {
    return null
  }
}

async function acquireSlot() {
  if (activeFetches < MAX_CONCURRENT_FETCHES) {
    activeFetches++
    return
  }
  await new Promise<void>((resolve) => waiting.push(resolve))
  activeFetches++
}

function releaseSlot() {
  activeFetches--
  waiting.shift()?.()
}

async function download(domain: string): Promise<Buffer | null> {
  await acquireSlot()
  try {
    const response = await fetch(getScreenshotUrl(domain), {
      // The screenshot is cached on our side from here on, so Next's own
      // fetch cache would only duplicate it.
      cache: "no-store",
      signal: AbortSignal.timeout(45_000),
    })
    if (!response.ok) {
      console.error(`[competitor-shot DEBUG] ${domain}: fetch not ok`, response.status)
      return null
    }

    const raw = new Uint8Array(await response.arrayBuffer())
    if (raw.byteLength > MAX_DOWNLOAD_BYTES) {
      console.error(`[competitor-shot DEBUG] ${domain}: too large`, raw.byteLength)
      return null
    }

    // Over quota, microlink answers with a JSON error rather than an image,
    // and a 200 alone does not tell the two apart. The magic bytes do.
    const kind = detectImageKind(raw)?.ext
    if (kind !== "png") {
      console.error(
        `[competitor-shot DEBUG] ${domain}: not png, kind=${kind}`,
        Buffer.from(raw.slice(0, 300)).toString("utf8")
      )
      return null
    }

    const bytes = await encode(raw)
    await store(domain, bytes)
    console.error(`[competitor-shot DEBUG] ${domain}: stored ok`, bytes.length)
    return bytes
  } catch (error) {
    console.error(`[competitor-shot DEBUG] ${domain}: threw`, error)
    return null
  } finally {
    releaseSlot()
  }
}

/** Seven cards asking for the same cold domain at once should still be one
 * upstream render, not seven. */
function refresh(domain: string): Promise<Buffer | null> {
  const existing = inFlight.get(domain)
  if (existing) return existing

  const pending = download(domain)
    .then((bytes) => {
      if (bytes) failedAt.delete(domain)
      else failedAt.set(domain, Date.now())
      return bytes
    })
    .finally(() => inFlight.delete(domain))

  inFlight.set(domain, pending)
  return pending
}

function recentlyFailed(domain: string) {
  const at = failedAt.get(domain)
  return at !== undefined && Date.now() - at < RETRY_AFTER_FAILURE_MS
}

/** Returns the domain's homepage screenshot, fetching it the first time and
 * reading it from disk on every call after that. Null means the card should
 * fall back to its wordmark: either the name is not a hostname, or microlink
 * had nothing for us and it is too soon to ask again. */
export async function getCompetitorShot(domain: string): Promise<CompetitorShot | null> {
  if (!isCacheableDomain(domain)) return null

  const stored = await readStored(domain)
  if (stored) {
    const stale = Date.now() - stored.mtimeMs > REFRESH_AFTER_MS
    // Serve what we have either way; a stale copy is replaced behind the
    // response rather than making this viewer wait for a new render.
    if (stale && !recentlyFailed(domain)) void refresh(domain)
    return { bytes: stored.bytes, etag: etagFor(stored.bytes) }
  }

  const adopted = await adoptLegacy(domain)
  if (adopted) return { bytes: adopted, etag: etagFor(adopted) }

  if (recentlyFailed(domain)) return null

  const fetched = await refresh(domain)
  return fetched ? { bytes: fetched, etag: etagFor(fetched) } : null
}
