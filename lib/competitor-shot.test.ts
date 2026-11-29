import { mkdtemp, readFile, readdir, utimes, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import sharp from "sharp"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { isCacheableDomain } from "@/lib/competitor-shot"

describe("isCacheableDomain", () => {
  it("allows ordinary registrable domains", () => {
    for (const domain of [
      "apollo.io",
      "lemlist.com",
      "smartlead.ai",
      "mail.google.co.uk",
      "x-1.example-site.com",
    ]) {
      expect(isCacheableDomain(domain), domain).toBe(true)
    }
  })

  it("rejects anything carrying a scheme, path, port or query", () => {
    for (const value of [
      "https://apollo.io",
      "apollo.io/pricing",
      "apollo.io:8080",
      "apollo.io?x=1",
      "apollo.io#top",
    ]) {
      expect(isCacheableDomain(value), value).toBe(false)
    }
  })

  // The stored file is named after the domain, so a value that escapes the
  // label charset is both an invalid hostname and a path traversal.
  it("rejects path separators and traversal", () => {
    for (const value of ["../etc/passwd", "a/../../b.com", "..", "./x.com"]) {
      expect(isCacheableDomain(value), value).toBe(false)
    }
  })

  it("rejects hosts that are not public sites", () => {
    for (const value of ["localhost", "127.0.0.1", "10.0.0.1", "[::1]", "169.254.169.254"]) {
      expect(isCacheableDomain(value), value).toBe(false)
    }
  })

  it("rejects single labels and malformed label boundaries", () => {
    for (const value of ["", "io", "-apollo.io", "apollo-.io", "apollo..io", "apollo.io."]) {
      expect(isCacheableDomain(value), value).toBe(false)
    }
  })

  it("rejects a hostname longer than DNS allows", () => {
    expect(isCacheableDomain(`${"a".repeat(250)}.com`)).toBe(false)
  })
})

/** A stand-in for what microlink returns: a full-page render, far larger than
 * the tile that will display it. */
function upstreamPng(shade: number) {
  return sharp({
    create: {
      width: 2560,
      height: 1600,
      channels: 3,
      background: { r: shade, g: shade, b: shade },
    },
  })
    .png()
    .toBuffer()
}

const isWebp = (bytes: Buffer) =>
  bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
  bytes.subarray(8, 12).toString("ascii") === "WEBP"

function okPng(body: Buffer) {
  return new Response(new Uint8Array(body), {
    status: 200,
    headers: { "Content-Type": "image/png" },
  })
}

describe("getCompetitorShot", () => {
  let dir: string
  let fetchMock: ReturnType<typeof vi.fn>

  /** The cache directory and the in-process dedupe/backoff maps are both
   * module state, so each test gets its own copy of the module. */
  async function loadModule() {
    vi.resetModules()
    process.env.COMPETITOR_SHOT_DIR = dir
    return import("@/lib/competitor-shot")
  }

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "shot-test-"))
    fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    delete process.env.COMPETITOR_SHOT_DIR
  })

  it("stores a downscaled webp rather than the megabytes that arrive", async () => {
    const png = await upstreamPng(40)
    fetchMock.mockResolvedValue(okPng(png))

    const { getCompetitorShot } = await loadModule()
    const shot = await getCompetitorShot("apollo.io")

    expect(shot).not.toBeNull()
    expect(isWebp(shot!.bytes)).toBe(true)
    expect(shot!.bytes.byteLength).toBeLessThan(png.byteLength / 10)
    expect(await readdir(dir)).toEqual(["apollo.io.webp"])

    const { width, height } = await sharp(shot!.bytes).metadata()
    expect({ width, height }).toEqual({ width: 480, height: 520 })
  })

  it("makes one upstream request when a page of cards asks at once", async () => {
    const png = await upstreamPng(60)
    fetchMock.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve(okPng(png)), 20))
    )

    const { getCompetitorShot } = await loadModule()
    const shots = await Promise.all(
      Array.from({ length: 7 }, () => getCompetitorShot("apollo.io"))
    )

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(shots.every((s) => s !== null && isWebp(s.bytes))).toBe(true)
  })

  it("never caches the JSON microlink returns once the quota is gone", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ status: "fail", code: "ERATE" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    )

    const { getCompetitorShot } = await loadModule()

    expect(await getCompetitorShot("apollo.io")).toBeNull()
    expect(await readdir(dir)).toEqual([])
  })

  it("backs off rather than re-asking after a failure", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 429 }))

    const { getCompetitorShot } = await loadModule()
    expect(await getCompetitorShot("apollo.io")).toBeNull()
    expect(await getCompetitorShot("apollo.io")).toBeNull()

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("re-encodes a png left by the earlier cache instead of re-fetching", async () => {
    await writeFile(join(dir, "apollo.io.png"), await upstreamPng(90))

    const { getCompetitorShot } = await loadModule()
    const shot = await getCompetitorShot("apollo.io")

    expect(shot).not.toBeNull()
    expect(isWebp(shot!.bytes)).toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()
    // The png is replaced, not left behind to be converted again.
    expect(await readdir(dir)).toEqual(["apollo.io.webp"])
  })

  it("serves a stale copy at once and replaces it behind the response", async () => {
    const stale = await sharp(await upstreamPng(10)).webp().toBuffer()
    const target = join(dir, "apollo.io.webp")
    await writeFile(target, stale)
    const longAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    await utimes(target, longAgo, longAgo)

    fetchMock.mockResolvedValue(okPng(await upstreamPng(200)))

    const { getCompetitorShot } = await loadModule()
    const shot = await getCompetitorShot("apollo.io")

    // The viewer gets the copy that already existed, not a wait for a render.
    expect(shot!.bytes.equals(stale)).toBe(true)

    await vi.waitFor(async () => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
      const onDisk = await readFile(target)
      expect(onDisk.equals(stale)).toBe(false)
    })
  })

  it("leaves a fresh copy alone", async () => {
    const fresh = await sharp(await upstreamPng(10)).webp().toBuffer()
    await writeFile(join(dir, "apollo.io.webp"), fresh)

    const { getCompetitorShot } = await loadModule()
    await getCompetitorShot("apollo.io")

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("changes the etag when the stored bytes change", async () => {
    const target = join(dir, "apollo.io.webp")

    await writeFile(target, await sharp(await upstreamPng(10)).webp().toBuffer())
    const { getCompetitorShot } = await loadModule()
    const first = await getCompetitorShot("apollo.io")

    await writeFile(target, await sharp(await upstreamPng(240)).webp().toBuffer())
    const { getCompetitorShot: reread } = await loadModule()
    const second = await reread("apollo.io")

    expect(first!.etag).not.toEqual(second!.etag)
    expect(first!.etag).toMatch(/^"[A-Za-z0-9_-]+"$/)
  })
})
