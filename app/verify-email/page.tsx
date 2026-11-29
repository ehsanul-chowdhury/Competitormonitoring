import { redirect } from "next/navigation"

import { getSession } from "@/lib/firebase/session"
import { AuthShell } from "@/components/auth/auth-shell"
import { VerifyEmailPanel } from "@/components/auth/verify-email-panel"

export default async function VerifyEmailPage() {
  const session = await getSession()
  if (!session) redirect("/login")
  if (session.user.emailVerified) redirect("/dashboard")

  return (
    <AuthShell>
      <VerifyEmailPanel email={session.user.email} />
    </AuthShell>
  )
}
