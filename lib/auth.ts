import "server-only"
import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { emailOTP } from "better-auth/plugins"
import { prisma } from "@/lib/db"
import { sendEmail } from "@/lib/email"
import { signInOtpEmailHtml, verificationEmailHtml } from "@/lib/email-templates"
import { DEV_OTP_CODE, OTP_LENGTH, isDevOtpEnabled } from "@/lib/dev-auth"

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 8,
    maxPasswordLength: 72,
  },
  // Soft verification, not a login gate: the account is usable right away
  // (autoSignIn above), and this just gets a "confirm your email" link into
  // their inbox and a banner into the app until they click it. Blocking sign
  // in on verification is the stricter pattern some SaaS use, but it adds
  // signup friction this product doesn't need.
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Verify your email for IntelFlock",
        html: verificationEmailHtml({ name: user.name, url }),
      })
    },
  },
  socialProviders:
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        }
      : undefined,
  // Without `trustedProviders`, linking a Google sign-in onto an existing
  // email/password account only happens once that account's own email is
  // verified, but verification here is soft (see above), so someone who
  // signed up with a password and hasn't clicked the link yet would hit a
  // dead end trying to sign in with Google using the same address. Google
  // already verifies the email itself, so it's safe to trust it to link
  // straight onto the matching account either way.
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
    },
  },
  // A code to the address beats a password for the common case: it is the
  // only credential that cannot be reused from another breached site, and it
  // proves the address in the same step, so an OTP account never lands in
  // the unverified state the banner above exists to chase. Password sign-in
  // stays enabled behind "Use password instead" for people who want it.
  plugins: [
    emailOTP({
      otpLength: OTP_LENGTH,
      expiresIn: 60 * 10,
      // Six digits is ~1 in a million per guess, which is only safe while
      // guesses are capped. After this many wrong attempts the code is burned
      // and they have to request a new one.
      allowedAttempts: 5,
      // Codes are hashed at rest, so a leaked verification row cannot be
      // replayed into a session the way a plaintext code could.
      storeOTP: "hashed",
      // Returning undefined hands generation back to Better Auth, which is
      // what every address gets in a production build. See lib/dev-auth.ts.
      generateOTP: () => (isDevOtpEnabled() ? DEV_OTP_CODE : undefined),
      sendVerificationOTP: async ({ email, otp }) => {
        await sendEmail({
          to: email,
          subject: `${otp} is your IntelFlock sign-in code`,
          html: signInOtpEmailHtml({ otp }),
        })
      },
    }),
  ],
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
})
