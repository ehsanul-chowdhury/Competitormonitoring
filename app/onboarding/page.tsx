import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"
import { apiFetch } from "@/lib/backend-client"
import { getCurrentWorkspace } from "@/lib/workspace"
import { AuthShell } from "@/components/auth/auth-shell"
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard"
import { PendingInvitations } from "@/components/onboarding/pending-invitations"

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  // `?new=1` is how the workspace switcher reaches this page deliberately.
  // Without it, anyone who already has a workspace is bounced to the dashboard
  // and could never create a second one.
  const isCreatingAdditional = (await searchParams).new === "1"

  // Verified here rather than left to the middleware, which only checks that
  // a session cookie exists. An expired or revoked cookie passes that check,
  // and getCurrentWorkspace() below returns null for "signed out" and "no
  // workspace yet" alike — so without this, someone whose session has lapsed
  // is shown the setup form and only discovers it is dead when the API
  // rejects the submit with a bare "Unauthorized".
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) {
    redirect("/login")
  }

  const workspace = await getCurrentWorkspace()
  if (workspace && !isCreatingAdditional) {
    redirect("/dashboard")
  }

  const invitationRows = await apiFetch<
    { id: string; role: "owner" | "admin" | "member"; workspace: { name: string } }[]
  >(session.user, "/invitations/pending")

  const invitations = invitationRows.map((row) => ({
    id: row.id,
    role: row.role,
    workspaceName: row.workspace.name,
  }))

  return (
    <AuthShell>
      {invitations.length > 0 && (
        <div className="mb-7 flex flex-col gap-3 border-b border-border pb-7">
          <div className="flex flex-col gap-1">
            <h2 className="text-sm font-semibold tracking-[-0.014em]">
              You&apos;ve been invited
            </h2>
            <p className="text-xs text-muted-foreground">
              Join an existing workspace, or set up your own below.
            </p>
          </div>
          <PendingInvitations invitations={invitations} />
        </div>
      )}

      <OnboardingWizard isAdditional={isCreatingAdditional} />
    </AuthShell>
  )
}
