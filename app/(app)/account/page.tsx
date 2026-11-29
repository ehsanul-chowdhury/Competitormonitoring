import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { Gear } from "@phosphor-icons/react/ssr"

import { auth } from "@/lib/auth"
import { resolveDisplayName } from "@/lib/utils"
import { PageHeader } from "@/components/app-shell/page-header"
import { ChangePasswordForm } from "@/components/account/change-password-form"
import { ProfileForm } from "@/components/account/profile-form"

export default async function AccountPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) {
    redirect("/login")
  }

  const { user } = session

  return (
    <>
      <PageHeader
        icon={Gear}
        title="Account"
        meta="Profile and sign-in"
      />

      <ProfileForm
        name={resolveDisplayName(user.name, user.email)}
        email={user.email}
        image={user.image ?? null}
      />

      <ChangePasswordForm />
    </>
  )
}
