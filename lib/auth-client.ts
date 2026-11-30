"use client"

import {
  createUserWithEmailAndPassword,
  signInWithCustomToken,
  GoogleAuthProvider,
  signInWithRedirect,
  getRedirectResult,
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updatePassword,
  updateProfile,
  type User,
} from "firebase/auth"

import { clientAuth } from "@/lib/firebase/client"

export type AuthError = { code: string; message: string }
export type AuthResult<T = null> = { data: T | null; error: AuthError | null }

/** Firebase reports a wrong address and a wrong password identically, on
 * purpose, so an attacker cannot use the form to discover which addresses
 * have accounts. The UI already has copy for that case. */
const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "Incorrect email or password.",
  "auth/invalid-email": "That doesn't look like a valid email address.",
  "auth/user-disabled": "That account has been disabled.",
  "auth/email-already-in-use": "An account with that address already exists.",
  "auth/weak-password": "Choose a longer password — at least 8 characters.",
  "auth/too-many-requests": "Too many attempts. Wait a moment and try again.",
  "auth/network-request-failed": "Couldn't reach the server. Check your connection.",
  "auth/requires-recent-login": "Sign in again before changing your password.",
  // Shown until someone enables the provider in the Firebase console.
  "auth/operation-not-allowed": "Google sign-in isn't enabled for this project yet.",
  "auth/popup-closed-by-user": "Sign-in was cancelled.",
  "auth/popup-blocked": "Your browser blocked the sign-in popup.",
  // Firebase reports an un-enabled provider under several codes depending on
  // whether it was never configured or configured and switched off.
  "auth/configuration-not-found": "Google sign-in isn't enabled for this project yet.",
  "auth/internal-error": "Google sign-in isn't enabled for this project yet.",
  // Not a real Firebase code — thrown by `completeRedirectSignIn` below.
  "auth/redirect-blocked-by-browser":
    "Your browser's privacy protection blocked Google sign-in. Try disabling Shields (Brave) or tracking protection for this site, or sign in with your email instead.",
}

/** The code the sign-in form already branches on, so its copy keeps working. */
const LEGACY_CODES: Record<string, string> = {
  "auth/invalid-credential": "INVALID_EMAIL_OR_PASSWORD",
  "auth/wrong-password": "INVALID_EMAIL_OR_PASSWORD",
  "auth/user-not-found": "INVALID_EMAIL_OR_PASSWORD",
}

function toAuthError(error: unknown): AuthError {
  const code = (error as { code?: string })?.code ?? "auth/unknown"
  return {
    code: LEGACY_CODES[code] ?? code,
    message: MESSAGES[code] ?? "Something went wrong. Try again.",
  }
}

/** Trades the ID token for an httpOnly cookie. Until this resolves the server
 * has no session, so navigating earlier would bounce straight back to login. */
async function establishSession(user: User) {
  const idToken = await user.getIdToken()
  const res = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  })
  if (!res.ok) throw { code: "auth/session-failed" }
}

export const signIn = {
  async email({ email, password }: { email: string; password: string }): Promise<AuthResult> {
    try {
      const { user } = await signInWithEmailAndPassword(clientAuth(), email, password)
      await establishSession(user)
      return { data: null, error: null }
    } catch (error) {
      return { data: null, error: toAuthError(error) }
    }
  },

  /** A popup needs the popup and the opener tab to share storage to hand the
   * result back, which Safari's ITP and Brave's Shields both block by
   * default — Firebase reports that as "popup closed by user" even when the
   * sign-in itself succeeded. A full-page redirect has no such dependency, at
   * the cost of leaving and returning to the page; see
   * `completeRedirectSignIn` for the other half. */
  async social({ provider }: { provider: "google"; callbackURL?: string }): Promise<AuthResult> {
    if (provider !== "google") {
      return { data: null, error: { code: "auth/unsupported", message: "Unsupported provider." } }
    }

    try {
      // Flagged so `completeRedirectSignIn` can tell "we left for Google and
      // came back empty-handed" apart from "this is just a normal page load."
      sessionStorage.setItem(REDIRECT_PENDING_KEY, "1")
      await signInWithRedirect(clientAuth(), new GoogleAuthProvider())
      return { data: null, error: null }
    } catch (error) {
      sessionStorage.removeItem(REDIRECT_PENDING_KEY)
      return { data: null, error: toAuthError(error) }
    }
  },
}

const REDIRECT_PENDING_KEY = "auth:google-redirect-pending"

/** Picks up where `signIn.social` left off after the browser navigates back
 * from Google. Resolves to `null` on an ordinary page load that was never a
 * redirect return, so callers can run this unconditionally on mount. */
export async function completeRedirectSignIn(): Promise<AuthResult<null> & { signedIn: boolean }> {
  const wasPending = sessionStorage.getItem(REDIRECT_PENDING_KEY) === "1"
  sessionStorage.removeItem(REDIRECT_PENDING_KEY)

  try {
    const result = await getRedirectResult(clientAuth())
    if (!result) {
      // We left for Google and came back with nothing — not an ordinary page
      // load. Privacy features that isolate storage across the redirect
      // (Brave Shields, some tracking-protection modes) make Firebase lose
      // the pending sign-in this way, silently and without throwing.
      if (wasPending) {
        return { data: null, error: toAuthError({ code: "auth/redirect-blocked-by-browser" }), signedIn: false }
      }
      return { data: null, error: null, signedIn: false }
    }

    await establishSession(result.user)
    return { data: null, error: null, signedIn: true }
  } catch (error) {
    return { data: null, error: toAuthError(error), signedIn: false }
  }
}

export const signUp = {
  async email({
    email,
    password,
    name,
  }: {
    email: string
    password: string
    name?: string
  }): Promise<AuthResult> {
    try {
      const { user } = await createUserWithEmailAndPassword(clientAuth(), email, password)
      if (name) await updateProfile(user, { displayName: name })
      // Soft verification, as before: the account works straight away and the
      // banner chases the confirmation.
      void sendEmailVerification(user).catch(() => {})
      await establishSession(user)
      return { data: null, error: null }
    } catch (error) {
      return { data: null, error: toAuthError(error) }
    }
  },
}

export async function signOut(): Promise<AuthResult> {
  try {
    await firebaseSignOut(clientAuth())
    await fetch("/api/auth/session", { method: "DELETE" })
    return { data: null, error: null }
  } catch (error) {
    return { data: null, error: toAuthError(error) }
  }
}

export async function updateUser({ name }: { name?: string }): Promise<AuthResult> {
  const user = clientAuth().currentUser
  if (!user) return { data: null, error: { code: "auth/no-user", message: "You're signed out." } }

  try {
    if (name !== undefined) await updateProfile(user, { displayName: name })
    return { data: null, error: null }
  } catch (error) {
    return { data: null, error: toAuthError(error) }
  }
}

export async function changePassword({
  currentPassword,
  newPassword,
  revokeOtherSessions,
}: {
  currentPassword: string
  newPassword: string
  revokeOtherSessions?: boolean
}): Promise<AuthResult> {
  const user = clientAuth().currentUser
  if (!user?.email) {
    return { data: null, error: { code: "auth/no-user", message: "You're signed out." } }
  }

  try {
    // Firebase requires a recent sign-in before a password change, so prove
    // the current one rather than leaving the user with a confusing failure.
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword))
    await updatePassword(user, newPassword)

    if (revokeOtherSessions) {
      // Revocation is a privileged operation, so the server does it and hands
      // this device a fresh cookie in the same step.
      const idToken = await user.getIdToken(true)
      await fetch("/api/auth/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      })
    }

    return { data: null, error: null }
  } catch (error) {
    return { data: null, error: toAuthError(error) }
  }
}

export async function sendVerificationEmail(): Promise<AuthResult> {
  const user = clientAuth().currentUser
  if (!user) return { data: null, error: { code: "auth/no-user", message: "You're signed out." } }

  try {
    await sendEmailVerification(user)
    return { data: null, error: null }
  } catch (error) {
    return { data: null, error: toAuthError(error) }
  }
}

async function readError(res: Response, fallback: string) {
  const body = await res.json().catch(() => null)
  return (body as { error?: string } | null)?.error ?? fallback
}

/** Sign-in by emailed code. Firebase has no provider for this, so the server
 * checks the code and signs a custom token the browser redeems — Firebase
 * still owns the identity, the code is just how it is proved. */
export const emailOtp = {
  async sendVerificationOtp({ email }: { email: string; type?: string }): Promise<AuthResult> {
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      })
      if (!res.ok) {
        return {
          data: null,
          error: { code: "otp/send-failed", message: await readError(res, "We couldn't send that code.") },
        }
      }
      return { data: null, error: null }
    } catch {
      return {
        data: null,
        error: { code: "otp/network", message: "Couldn't reach the server. Check your connection." },
      }
    }
  },

  async verify({ email, otp }: { email: string; otp: string }): Promise<AuthResult> {
    try {
      const res = await fetch("/api/auth/otp", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: otp }),
      })
      if (!res.ok) {
        return {
          data: null,
          error: { code: "otp/invalid", message: await readError(res, "That code isn't right.") },
        }
      }

      const { customToken } = (await res.json()) as { customToken: string }
      const { user } = await signInWithCustomToken(clientAuth(), customToken)
      await establishSession(user)
      return { data: null, error: null }
    } catch (error) {
      return { data: null, error: toAuthError(error) }
    }
  },
}
