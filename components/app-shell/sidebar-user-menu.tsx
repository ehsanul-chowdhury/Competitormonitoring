"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { DotsThree, Gear, SignOut } from "@phosphor-icons/react/ssr"

import { signOut } from "@/lib/auth-client"
import { cn, avatarToneForName, resolveDisplayName } from "@/lib/utils"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

const ROLE_LABELS = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
} as const

export type WorkspaceRoleName = keyof typeof ROLE_LABELS

export function SidebarUserMenu({
  userEmail,
  userName,
  userImage,
  role,
}: {
  userEmail: string
  userName?: string | null
  userImage?: string | null
  role?: WorkspaceRoleName
}) {
  const router = useRouter()
  const displayName = resolveDisplayName(userName, userEmail)
  const initial = displayName.charAt(0).toUpperCase()
  const tone = avatarToneForName(userEmail)

  async function handleSignOut() {
    await signOut()
    router.push("/login")
    router.refresh()
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className="flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left outline-none transition-colors hover:bg-sidebar-accent aria-expanded:bg-sidebar-accent group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
            aria-label="Account menu"
          >
            <Avatar className="size-8 shrink-0">
              {userImage && <AvatarImage src={userImage} alt="" />}
              <AvatarFallback className={cn("text-xs font-semibold", tone)}>
                {initial}
              </AvatarFallback>
            </Avatar>
            <span className="flex min-w-0 flex-1 flex-col group-data-[collapsible=icon]:hidden">
              <span className="truncate text-sm leading-5 font-semibold tracking-[-0.01em]">
                {displayName}
              </span>
              {role && (
                <span className="truncate text-xs leading-4 text-muted-foreground">
                  {ROLE_LABELS[role]}
                </span>
              )}
            </span>
            <DotsThree
              weight="bold"
              className="size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden"
            />
          </button>
        }
      />
      <DropdownMenuContent align="start" side="top" className="w-60 p-1.5">
        <div className="flex items-center gap-2.5 px-2 py-2">
          <Avatar className="size-9 shrink-0">
            {userImage && <AvatarImage src={userImage} alt="" />}
            <AvatarFallback
              className={cn("font-semibold", tone)}
            >
              {initial}
            </AvatarFallback>
          </Avatar>
          {/* min-w-0 lets the truncation engage. Without it the flex
              child refuses to shrink and long addresses blow out the menu. */}
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium leading-tight">
              {displayName}
            </span>
            <span className="truncate text-xs leading-tight text-muted-foreground">
              {userEmail}
            </span>
          </div>
        </div>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          className="gap-2.5 px-2 py-2 text-sm"
          render={<Link href="/account" />}
        >
          <Gear className="size-4" />
          Account settings
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem className="gap-2.5 px-2 py-2 text-sm" onClick={handleSignOut}>
          <SignOut className="size-4" />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
