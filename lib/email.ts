import "server-only"
import nodemailer, { type Transporter } from "nodemailer"

const FROM = process.env.EMAIL_FROM ?? "IntelFlock <no-reply@localhost>"

/** Built once and reused: a transport opens a connection pool, and making a
 * new one per message leaves sockets behind under any real load. */
let transport: Transporter | null = null

function smtpTransport(): Transporter | null {
  const host = process.env.SMTP_HOST?.trim()
  if (!host) return null
  if (transport) return transport

  const port = Number(process.env.SMTP_PORT ?? 587)
  const user = process.env.SMTP_USER?.trim()
  const pass = process.env.SMTP_PASSWORD

  transport = nodemailer.createTransport({
    host,
    port,
    // 465 is implicit TLS; everything else starts in the clear and upgrades
    // with STARTTLS, which is what most providers expect on 587.
    secure: port === 465,
    ...(user ? { auth: { user, pass } } : {}),
  })
  return transport
}

/** Without SMTP configured the message lands in the server log rather than an
 * inbox, so local development never silently drops a sign-in code. */
export async function sendEmail({
  to,
  subject,
  html,
}: {
  to: string
  subject: string
  html: string
}) {
  const mailer = smtpTransport()

  if (!mailer) {
    // Only safe to pretend-send outside production: there, a missing
    // transport must fail loudly rather than tell the caller a code went out
    // when nobody can read the server log to get it.
    if (process.env.NODE_ENV === "production") {
      throw new Error("Failed to send email: SMTP_HOST is not configured.")
    }

    console.log(`\n[email:dev] SMTP_HOST not set, would send to ${to}`)
    console.log(`[email:dev] Subject: ${subject}`)
    console.log(`[email:dev] ${html}\n`)
    return
  }

  try {
    await mailer.sendMail({ from: FROM, to, subject, html })
  } catch (error) {
    throw new Error(
      `Failed to send email to ${to}: ${error instanceof Error ? error.message : String(error)}`
    )
  }
}

/** Surfaced on the sign-in screen: without a transport a code can be issued
 * but never delivered, and saying so beats a silent dead end. */
export function isEmailConfigured() {
  return Boolean(process.env.SMTP_HOST?.trim())
}
