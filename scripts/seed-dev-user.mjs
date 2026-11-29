/**
 * Creates a known Firebase account for local sign-in, so getting into the app
 * while developing is one step rather than a round trip through email.
 *
 *   pnpm auth:seed:dev
 *
 * Refuses to run against a production build: this password is written down in
 * .env.example, which makes it a published credential.
 */
import { cert, getApps, initializeApp } from "firebase-admin/app"
import { getAuth } from "firebase-admin/auth"

const EMAIL = process.env.DEV_USER_EMAIL ?? "dev@intelflock.local"
const PASSWORD = process.env.DEV_USER_PASSWORD ?? "intelflock-dev"

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to seed a published credential into a production build.")
  process.exit(1)
}

const encoded = process.env.FIREBASE_SERVICE_ACCOUNT_B64?.trim()
if (!encoded) {
  console.error("FIREBASE_SERVICE_ACCOUNT_B64 is not set.")
  process.exit(1)
}

const sa = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"))
const app = getApps()[0] ?? initializeApp({ credential: cert(sa) })
const auth = getAuth(app)

try {
  const existing = await auth.getUserByEmail(EMAIL).catch(() => null)
  if (existing) {
    await auth.updateUser(existing.uid, { password: PASSWORD, emailVerified: true })
    console.log(`Reset the password for ${EMAIL}.`)
  } else {
    await auth.createUser({
      email: EMAIL,
      password: PASSWORD,
      emailVerified: true,
      displayName: "Dev User",
    })
    console.log(`Created ${EMAIL}.`)
  }
  console.log(`Sign in at /login with ${EMAIL} / ${PASSWORD}`)
} catch (error) {
  console.error(error.errorInfo?.message ?? error.message)
  process.exitCode = 1
}
