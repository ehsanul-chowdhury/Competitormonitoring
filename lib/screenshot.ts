/**
 * Homepage screenshot via microlink.io, which needs no API key.
 * `embed=screenshot.url` serves the rendered PNG directly rather than JSON
 * describing it. The keyless tier is a daily quota, so this is fetched once
 * per domain and stored — see lib/competitor-shot.ts — never linked straight
 * from an <img>, which spends a request on every render.
 */
export function getScreenshotUrl(domain: string): string {
  const params = new URLSearchParams({
    url: `https://${domain}`,
    screenshot: "true",
    meta: "false",
    embed: "screenshot.url",
  })
  return `https://api.microlink.io/?${params.toString()}`
}

/**
 * Favicon for a domain, via Google's public S2 service: no key, and it falls
 * back through the site's own icon declarations rather than only /favicon.ico.
 * Rendered with a referrer policy that keeps our page URL out of the request.
 */
export function getFaviconUrl(domain: string, size = 64): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=${size}`
}
