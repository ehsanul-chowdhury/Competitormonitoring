"use client"

import { getApp, getApps, initializeApp } from "firebase/app"
import { getAuth } from "firebase/auth"

/** Browser configuration. These values ship in the client bundle by design —
 * they identify the project rather than authorise anything. Access is decided
 * by Firebase security rules and by this app's own session checks. */
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

export function firebaseClient() {
  return getApps().length > 0 ? getApp() : initializeApp(config)
}

export function clientAuth() {
  return getAuth(firebaseClient())
}
