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

/** Most PaaS hosts (Railway included) block outbound SMTP ports to curb spam,
 * so raw SMTP from a deployed instance can time out no matter how correct the
 * credentials are. Resend's API rides over plain HTTPS instead, so it is
 * preferred whenever a key is configured. */
async function sendViaResend({
  to,
  subject,
  html,
}: {
  to: string
  subject: string
  html: string
}) {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  if (!apiKey) return false

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: FROM, to, subject, html }),
  })

  if (!res.ok) {
    const body = await res.text().catch(() => "")
    throw new Error(`Failed to send email to ${to}: Resend responded ${res.status} ${body}`)
  }

  return true
}

/** Same rationale as Resend above (HTTPS, not a blockable SMTP port), but
 * SendGrid also accepts a single verified sender address instead of a full
 * verified domain, so it works with no DNS access at all — e.g. a Railway
 * subdomain, which can't be pointed at a DNS-verification record. FROM must
 * match the address verified under Settings -> Sender Authentication ->
 * Single Sender Verification. */
async function sendViaSendGrid({
  to,
  subject,
  html,
}: {
  to: string
  subject: string
  html: string
}) {
  const apiKey = process.env.SENDGRID_API_KEY?.trim()
  if (!apiKey) return false

  const fromMatch = FROM.match(/<(.+)>/)
  const fromEmail = fromMatch ? fromMatch[1] : FROM
  const fromName = fromMatch ? FROM.slice(0, fromMatch.index).trim() : undefined

  const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: to }] }],
      from: { email: fromEmail, ...(fromName ? { name: fromName } : {}) },
      subject,
      content: [{ type: "text/html", value: html }],
    }),
  })

  if (!res.ok) {
    const body = await res.text().catch(() => "")
    throw new Error(`Failed to send email to ${to}: SendGrid responded ${res.status} ${body}`)
  }

  return true
}

/** Without a transport configured the message lands in the server log rather
 * than an inbox, so local development never silently drops a sign-in code. */
export async function sendEmail({
  to,
  subject,
  html,
}: {
  to: string
  subject: string
  html: string
}) {
  if (await sendViaResend({ to, subject, html })) return
  if (await sendViaSendGrid({ to, subject, html })) return

  const mailer = smtpTransport()

  if (!mailer) {
    // Only safe to pretend-send outside production: there, a missing
    // transport must fail loudly rather than tell the caller a code went out
    // when nobody can read the server log to get it. EMAIL_LOG_FALLBACK is an
    // explicit, temporary opt-out of that for a deployed instance with no
    // provider configured yet — the code still lands in the host's log
    // viewer instead of an inbox, so only turn this on while you are the
    // only one who can read those logs. Unset it once a real provider above
    // is configured.
    if (process.env.NODE_ENV === "production" && process.env.EMAIL_LOG_FALLBACK !== "true") {
      throw new Error("Failed to send email: no email provider is configured.")
    }

    console.log(`\n[email:fallback] No email provider configured, would send to ${to}`)
    console.log(`[email:fallback] Subject: ${subject}`)
    console.log(`[email:fallback] ${html}\n`)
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
  return Boolean(
    process.env.RESEND_API_KEY?.trim() ||
      process.env.SENDGRID_API_KEY?.trim() ||
      process.env.SMTP_HOST?.trim()
  )
}
