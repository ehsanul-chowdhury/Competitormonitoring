import "server-only"

export { FIREBASE_CONFIG_GLOBAL } from "@/lib/firebase/web-config"

import type { FirebaseWebConfig } from "@/lib/firebase/web-config"

/** The browser half of the Firebase configuration.
 *
 * Read on the server and handed to the page at render rather than inlined at
 * build time: NEXT_PUBLIC_ values are baked in while the image is built, and
 * the platform only supplies these at runtime, which left the deployed bundle
 * with an empty config.
 *
 * None of it is secret. Firebase identifies a project with these and decides
 * access by its own rules and this app's session checks, which is why they are
 * safe to ship to every visitor. */
export function firebaseWebConfig(): FirebaseWebConfig {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
  }
}
