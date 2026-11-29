import { NextResponse } from "next/server"
import { z } from "zod"

import { CODE_LENGTH, issueCode, verifyCode } from "@/lib/firebase/sign-in-code"

const sendSchema = z.object({ email: z.string().email() })
const verifySchema = z.object({
  email: z.string().email(),
  code: z.string().trim().length(CODE_LENGTH),
})

/** Issues a code. Always answers the same way whether or not an account
 * exists, so the form cannot be used to discover who has one. */
export async function POST(request: Request) {
  const parsed = sendSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 })
  }

  const result = await issueCode(parsed.data.email)
  if (!result.ok) {
    return NextResponse.json(
      {
        error:
          result.reason === "too-soon"
            ? "A code was just sent. Check your inbox before asking for another."
            : "We couldn't send that code. Try again shortly.",
      },
      { status: result.reason === "too-soon" ? 429 : 502 }
    )
  }

  return NextResponse.json({ ok: true })
}

/** Checks a code and returns a Firebase custom token the browser signs in
 * with. The session cookie itself is still minted by /api/auth/session. */
export async function PUT(request: Request) {
  const parsed = verifySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter the code from your email." }, { status: 400 })
  }

  const result = await verifyCode(parsed.data.email, parsed.data.code)
  if (!result.ok) {
    const message = {
      expired: "That code has expired. Ask for a new one.",
      incorrect: "That code isn't right.",
      "too-many-attempts": "Too many attempts. Ask for a new code.",
    }[result.reason]
    return NextResponse.json({ error: message }, { status: 400 })
  }

  return NextResponse.json({ customToken: result.customToken })
}
