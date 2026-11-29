"use client"

import { getApp, getApps, initializeApp } from "firebase/app"
import { getAuth } from "firebase/auth"

import { FIREBASE_CONFIG_GLOBAL, type FirebaseWebConfig } from "@/lib/firebase/web-config"

/** Written onto the page by the root layout. Falling back to the build-time
 * values keeps `next dev` working, where they come from .env.local. */
function config(): FirebaseWebConfig {
  const injected = (globalThis as Record<string, unknown>)[FIREBASE_CONFIG_GLOBAL] as
    | FirebaseWebConfig
    | undefined

  return (
    injected ?? {
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
    }
  )
}

export function firebaseClient() {
  return getApps().length > 0 ? getApp() : initializeApp(config())
}

export function clientAuth() {
  return getAuth(firebaseClient())
}
