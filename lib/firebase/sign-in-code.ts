import "server-only"
import { createHash, randomInt } from "node:crypto"

import { prisma } from "@/lib/db"
import { sendEmail } from "@/lib/email"
import { signInOtpEmailHtml } from "@/lib/email-templates"
import { firebaseAuth } from "@/lib/firebase/admin"

export const CODE_LENGTH = 6

const CODE_TTL_MS = 10 * 60 * 1000
/** Six digits is one in a million per guess, which is only safe while the
 * guesses are capped. After this many wrong tries the code is burned. */
const MAX_ATTEMPTS = 5
/** Stops the form being used to mail someone repeatedly. */
const RESEND_INTERVAL_MS = 30 * 1000

/** Stored hashed, so a leaked row cannot be replayed into a session. The code
 * is short and from a known alphabet, so the hash is only ever checked against
 * a candidate the caller supplies — there is nothing to brute force offline
 * that guessing the code directly would not already give you. */
function hash(code: string) {
  return createHash("sha256").update(code).digest("hex")
}

function normalise(email: string) {
  return email.toLowerCase().trim()
}

export type IssueResult =
  | { ok: true }
  | { ok: false; reason: "too-soon" | "send-failed" }

/** Issues a fresh code and emails it, replacing any code already outstanding
 * for that address so only the newest one works. */
export async function issueCode(rawEmail: string): Promise<IssueResult> {
  const email = normalise(rawEmail)

  const latest = await prisma.signInCode.findFirst({
    where: { email },
    orderBy: { createdAt: "desc" },
  })
  if (latest && Date.now() - latest.createdAt.getTime() < RESEND_INTERVAL_MS) {
    return { ok: false, reason: "too-soon" }
  }

  // randomInt is drawn from the same source as key material, unlike Math.random.
  const code = String(randomInt(0, 10 ** CODE_LENGTH)).padStart(CODE_LENGTH, "0")

  await prisma.signInCode.deleteMany({ where: { email } })
  await prisma.signInCode.create({
    data: { email, codeHash: hash(code), expiresAt: new Date(Date.now() + CODE_TTL_MS) },
  })

  try {
    await sendEmail({
      to: email,
      subject: `${code} is your IntelFlock sign-in code`,
      html: signInOtpEmailHtml({ otp: code }),
    })
  } catch (error) {
    // The row is useless without the mail, and leaving it would block a retry
    // until it expired.
    await prisma.signInCode.deleteMany({ where: { email } })
    console.error("[sign-in-code] could not send:", error)
    return { ok: false, reason: "send-failed" }
  }

  return { ok: true }
}

export type VerifyResult =
  | { ok: true; customToken: string }
  | { ok: false; reason: "expired" | "incorrect" | "too-many-attempts" }

/**
 * Checks a code and, on success, mints a Firebase custom token the browser can
 * sign in with. Firebase has no email-code provider of its own, but it will
 * accept a token this server signs — which is what lets the code be the only
 * credential while Firebase still owns the identity.
 */
export async function verifyCode(rawEmail: string, code: string): Promise<VerifyResult> {
  const email = normalise(rawEmail)

  const record = await prisma.signInCode.findFirst({
    where: { email },
    orderBy: { createdAt: "desc" },
  })
  if (!record || record.expiresAt.getTime() < Date.now()) {
    return { ok: false, reason: "expired" }
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    return { ok: false, reason: "too-many-attempts" }
  }

  if (record.codeHash !== hash(code.trim())) {
    await prisma.signInCode.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    })
    return { ok: false, reason: "incorrect" }
  }

  // Single use: consumed the moment it works.
  await prisma.signInCode.deleteMany({ where: { email } })

  const auth = firebaseAuth()
  const existing = await auth.getUserByEmail(email).catch(() => null)
  const user =
    existing ??
    (await auth.createUser({ email, emailVerified: true }))

  // Entering a code sent to the address proves the address, so a first-time
  // account starts verified rather than chasing a second confirmation.
  if (existing && !existing.emailVerified) {
    await auth.updateUser(existing.uid, { emailVerified: true })
  }

  return { ok: true, customToken: await auth.createCustomToken(user.uid) }
}
