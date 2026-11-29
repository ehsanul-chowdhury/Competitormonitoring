import { NextResponse } from "next/server"
import { z } from "zod"

import { firebaseAuth } from "@/lib/firebase/admin"
import { createSession, destroySession, getSessionUser } from "@/lib/firebase/session"

const bodySchema = z.object({ idToken: z.string().min(1) })

/**
 * Exchanges the short-lived ID token the browser holds after signing in for
 * an httpOnly session cookie. The token itself never has to be stored where
 * client-side script can reach it, and server components can read the session
 * without a round trip to Firebase on every render.
 */
export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Expected a JSON body" }, { status: 400 })
  }

  const parsed = bodySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Missing idToken" }, { status: 400 })
  }

  try {
    const user = await createSession(parsed.data.idToken)
    return NextResponse.json({ user })
  } catch (error) {
    // The caller is told nothing useful on purpose — a rejected token is the
    // ordinary case and naming the reason only helps someone guessing. The
    // server still needs it, though: a misconfigured deployment and a bad
    // password look identical from the outside otherwise.
    console.error("[auth/session] sign-in could not be verified:", error)
    return NextResponse.json({ error: "Could not verify that sign-in" }, { status: 401 })
  }
}

/**
 * Signs every other device out. Firebase revokes refresh tokens per user, so
 * the caller's own session is re-established from the token they just proved,
 * leaving them signed in here and nowhere else.
 */
export async function PATCH(request: Request) {
  const user = await getSessionUser()
  if (!user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Expected a JSON body" }, { status: 400 })
  }

  const parsed = bodySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Missing idToken" }, { status: 400 })
  }

  try {
    await firebaseAuth().revokeRefreshTokens(user.id)
    await createSession(parsed.data.idToken)
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: "Could not revoke those sessions" }, { status: 400 })
  }
}

export async function DELETE() {
  await destroySession()
  return NextResponse.json({ ok: true })
}
