"use client"

/** Google's own sign-in flow (GSI): a direct popup to accounts.google.com
 * with the result handed back via postMessage, no intermediate domain
 * involved. Used instead of Firebase's signInWithRedirect/signInWithPopup,
 * whose bounce through `<project>.firebaseapp.com` gets its storage wiped by
 * Brave Shields and similar anti-bounce-tracking protections, silently
 * dropping the sign-in. See lib/auth-client.ts for where the resulting
 * access token is handed to Firebase. */

const SCRIPT_SRC = "https://accounts.google.com/gsi/client"
const SCOPE = "openid email profile"

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient(config: {
            client_id: string
            scope: string
            callback: (response: { access_token?: string }) => void
            error_callback?: (error: { type: string }) => void
          }): { requestAccessToken: () => void }
        }
      }
    }
  }
}

let scriptPromise: Promise<void> | null = null

/** Idempotent — safe to call from every mount that might need it. */
export function loadGoogleIdentityServices(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Identity Services needs a browser."))
  }
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  if (scriptPromise) return scriptPromise

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`)
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true })
      existing.addEventListener("error", () => reject(new Error("Google script failed to load")), { once: true })
      return
    }

    const script = document.createElement("script")
    script.src = SCRIPT_SRC
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error("Google script failed to load"))
    document.head.appendChild(script)
  })

  return scriptPromise
}

export type GoogleTokenClient = { requestAccessToken: () => void }

/** Create once per mount and call `requestAccessToken` from inside the click
 * handler itself — the popup it opens only survives as a user gesture if
 * nothing async runs between the click and this call. */
export function createGoogleTokenClient({
  onToken,
  onError,
}: {
  onToken: (accessToken: string) => void
  onError: (message: string) => void
}): GoogleTokenClient {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
  if (!clientId) throw new Error("NEXT_PUBLIC_GOOGLE_CLIENT_ID is not configured")
  if (!window.google?.accounts?.oauth2) throw new Error("Google Identity Services has not loaded yet")

  const client = window.google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: SCOPE,
    callback: (response) => {
      if (response.access_token) {
        onToken(response.access_token)
      } else {
        onError("Google didn't return a sign-in token. Try again.")
      }
    },
    error_callback: (error) => {
      // A closed popup and a blocked one report identically here.
      if (error.type === "popup_closed") {
        onError("Sign-in was cancelled.")
      } else {
        onError("Your browser blocked Google sign-in. Check for a blocked popup or a privacy extension for this site.")
      }
    },
  })

  return { requestAccessToken: () => client.requestAccessToken() }
}
