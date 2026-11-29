import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"
import { apiFetch } from "@/lib/backend-client"
import { getCurrentWorkspace, getUserWorkspaces } from "@/lib/workspace"
import { AppSidebar } from "@/components/app-shell/app-sidebar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Checked before touching the workspace/notifications APIs at all: an
  // unverified account has nothing to gate per-feature, so there's no reason
  // to pay for those calls before bouncing to /verify-email.
  const session = await auth.api.getSession({ headers: await headers() })
  if (session && !session.user.emailVerified) {
    redirect("/verify-email")
  }

  const workspace = await getCurrentWorkspace()
  if (!workspace) {
    redirect("/onboarding")
  }

  const workspaces = await getUserWorkspaces()

  // Only the badge is read here. The bell itself sits in each page's header
  // and fetches the queue it renders, so the shell doesn't carry a payload
  // every page already has a place for.
  const { counts } = await apiFetch<{ counts: { review: number } }>(
    { id: workspace.userId, email: workspace.userEmail },
    `/notifications?workspaceId=${workspace.id}`
  )

  // The provider writes this cookie on every toggle but cannot read it back
  // itself, so without passing it in here a collapsed sidebar sprang open
  // again on the next navigation.
  const sidebarOpen = (await cookies()).get("sidebar_state")?.value !== "false"

  return (
    <SidebarProvider defaultOpen={sidebarOpen}>
      <AppSidebar
        workspaces={workspaces}
        activeWorkspaceId={workspace.id}
        badges={{ "/notifications": counts.review }}
        user={{
          email: workspace.userEmail,
          name: session?.user.name,
          image: session?.user.image,
          role: workspace.role,
        }}
      />
      {/* No bar across the top: each page opens with its own title row, and
          the utilities that used to live up here moved into the column. */}
      {/* One content column for every page under the shell, so the header
          row and the cards below it sit on the same left edge wherever you
          navigate. Pages render their own sections straight into it. */}
      <SidebarInset className="bg-background">
        <div className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col gap-5 px-5 py-6 sm:px-6">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
