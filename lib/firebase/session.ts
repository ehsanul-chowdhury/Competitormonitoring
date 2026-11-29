import "server-only"
import { cookies } from "next/headers"
import type { DecodedIdToken } from "firebase-admin/auth"

import { prisma } from "@/lib/db"
import { firebaseAuth } from "@/lib/firebase/admin"
import { SESSION_COOKIE } from "@/lib/firebase/session-cookie"

export { SESSION_COOKIE } from "@/lib/firebase/session-cookie"

/** Long enough that people are not signed out mid-week, short enough that a
 * stolen cookie expires on its own. Firebase caps session cookies at 14 days. */
const SESSION_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000

/** Only the fields callers actually read; the rest of the row stays put. */
function pick(row: {
  id: string
  email: string
  name: string | null
  emailVerified: boolean
  image: string | null
}): SessionUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    emailVerified: row.emailVerified,
    image: row.image,
  }
}

export type SessionUser = {
  id: string
  email: string
  name: string | null
  emailVerified: boolean
  image: string | null
}

/**
 * The local user row for a verified Firebase identity.
 *
 * Firebase owns the credential, but this table stays the thing the rest of the
 * schema points at — memberships, authored competitors, triage history. An
 * account that existed before the move is matched on its address and linked in
 * place, so it keeps the id all of that already references.
 */
export async function resolveUser(token: DecodedIdToken): Promise<SessionUser> {
  const email = token.email?.toLowerCase().trim()
  if (!email) {
    throw new Error("Firebase token carries no email address")
  }

  const linked = await prisma.user.findUnique({ where: { firebaseUid: token.uid } })
  if (linked) return pick(linked)

  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        firebaseUid: token.uid,
        // Firebase has verified the address itself by this point.
        emailVerified: existing.emailVerified || Boolean(token.email_verified),
      },
    })
    return pick(updated)
  }

  const created = await prisma.user.create({
    data: {
      id: token.uid,
      firebaseUid: token.uid,
      email,
      name: token.name ?? null,
      emailVerified: Boolean(token.email_verified),
      image: token.picture ?? null,
    },
  })
  return pick(created)
}

/** Exchanges a short-lived ID token from the browser for a session cookie, so
 * the browser never has to hold a renewable credential in JavaScript. */
export async function createSession(idToken: string) {
  const auth = firebaseAuth()
  const decoded = await auth.verifyIdToken(idToken, true)
  const user = await resolveUser(decoded)

  const cookie = await auth.createSessionCookie(idToken, {
    expiresIn: SESSION_MAX_AGE_MS,
  })

  const store = await cookies()
  store.set(SESSION_COOKIE, cookie, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_MS / 1000,
  })

  return user
}

export async function destroySession() {
  const store = await cookies()
  store.delete(SESSION_COOKIE)
}

/**
 * The signed-in user, or null. Checks revocation on every call: a disabled
 * account or a password change should end the session immediately rather than
 * when the cookie happens to expire.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const cookie = (await cookies()).get(SESSION_COOKIE)?.value
  if (!cookie) return null

  try {
    const decoded = await firebaseAuth().verifySessionCookie(cookie, true)
    return await resolveUser(decoded)
  } catch {
    return null
  }
}

/** Mirrors the shape callers already destructure, so reading the session is
 * the same expression everywhere it was before. */
export async function getSession(): Promise<{ user: SessionUser } | null> {
  const user = await getSessionUser()
  return user ? { user } : null
}
