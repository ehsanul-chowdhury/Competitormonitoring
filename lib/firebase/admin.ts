import "server-only"
import { cert, getApps, initializeApp, type App } from "firebase-admin/app"
import { getAuth } from "firebase-admin/auth"

/** The service account arrives base64-encoded because the private key inside
 * it is multi-line, and platform environment variables mangle raw newlines in
 * ways that are tedious to debug. */
function serviceAccount() {
  const encoded = process.env.FIREBASE_SERVICE_ACCOUNT_B64?.trim()
  if (!encoded) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_B64 is not set")
  }

  try {
    return JSON.parse(Buffer.from(encoded, "base64").toString("utf8"))
  } catch {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_B64 is not valid base64-encoded JSON")
  }
}

/** Next reloads modules between requests in development, so initialising
 * unconditionally would throw on the second call. */
let app: App | undefined

export function firebaseAdmin(): App {
  if (app) return app
  app = getApps()[0] ?? initializeApp({ credential: cert(serviceAccount()) })
  return app
}

export function firebaseAuth() {
  return getAuth(firebaseAdmin())
}
