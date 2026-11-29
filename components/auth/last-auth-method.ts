"use client"

import { useSyncExternalStore } from "react"

const STORAGE_KEY = "intelflock.last-auth-method"

export type AuthMethod = "code" | "password" | "google"

/** Which route the account holder took last time, so the one that will
 * actually work is marked before they guess. A convenience and nothing more:
 * private windows and blocked site data both throw on access, and the only
 * cost of losing the value is that no badge appears. */
export function rememberAuthMethod(method: AuthMethod) {
  try {
    window.localStorage.setItem(STORAGE_KEY, method)
  } catch {
    // Storage is unavailable; a badge is not worth failing a sign-in over.
  }
}

function readAuthMethod(): AuthMethod | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === "code" || value === "password" || value === "google" ? value : null
  } catch {
    return null
  }
}

/** The stored value only changes by navigating away to sign in, so there is
 * nothing to subscribe to; React still requires a stable subscribe function. */
function subscribeToNothing() {
  return () => {}
}

/** The server cannot read localStorage, so the badge has to be absent in the
 * server markup and appear on the client. useSyncExternalStore takes a
 * separate server snapshot for exactly this case, which an effect plus
 * setState would only fake after a second render pass. */
export function useLastAuthMethod(): AuthMethod | null {
  return useSyncExternalStore(subscribeToNothing, readAuthMethod, () => null)
}
