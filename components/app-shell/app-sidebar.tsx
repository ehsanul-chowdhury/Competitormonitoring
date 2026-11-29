"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  ArrowRight,
  ChatCircleDots,
  Gear,
  Lifebuoy,
} from "@phosphor-icons/react/ssr"

import { AiAssistantDialog } from "@/components/ai/ai-assistant-dialog"
import { AppSearch } from "@/components/app-shell/app-search"
import { NAV_SECTIONS } from "@/components/app-shell/nav-config"
import {
  SidebarUserMenu,
  type WorkspaceRoleName,
} from "@/components/app-shell/sidebar-user-menu"
import { ThemeToggle } from "@/components/app-shell/theme-toggle"
import {
  WorkspaceSwitcher,
  type SwitchableWorkspace,
} from "@/components/app-shell/workspace-switcher"
import { LogoMark } from "@/components/brand/logo-mark"
import { Button } from "@/components/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar"

/** The active row is a white card lifted off the grey column — a hairline and
 * a shallow shadow, no brand colour. In a column of this length the lift alone
 * says where you are, and a saturated bar would outshout the page beside it.
 * Hover only warms the row, so it never reads as a second selection. */
const NAV_ITEM_CLASSNAME =
  "h-10 gap-3 rounded-lg px-3 text-sm font-medium tracking-[-0.01em] text-sidebar-foreground transition-all hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground data-active:bg-sidebar-accent data-active:font-semibold data-active:text-sidebar-accent-foreground data-active:shadow-sm data-active:ring-1 data-active:ring-sidebar-border [&_svg]:size-[18px] [&_svg]:text-muted-foreground data-active:[&_svg]:text-sidebar-accent-foreground"

const SECTION_LABEL_CLASSNAME =
  "h-8 px-3 pt-4 pb-1.5 text-xs font-medium tracking-[0.04em] text-muted-foreground/80"

/** The brand and the workspace share one lockup, so the column opens with a
 * single block saying which product and which workspace rather than two. */
function BrandLockup({
  workspaces,
  activeWorkspaceId,
}: {
  workspaces: SwitchableWorkspace[]
  activeWorkspaceId: string
}) {
  return (
    // Collapsed, the row becomes a 48px rail with no room beside the mark, so
    // it stacks instead of hiding the control that gets you back out of it.
    <div className="flex items-center gap-2.5 px-1 py-1 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1.5 group-data-[collapsible=icon]:px-0">
      <Link
        href="/dashboard"
        aria-label="IntelFlock overview"
        className="surface-hero flex size-9 shrink-0 items-center justify-center rounded-lg text-white"
      >
        <LogoMark className="size-5" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col group-data-[collapsible=icon]:hidden">
        <span className="truncate text-[15px] leading-5 font-semibold tracking-[-0.015em]">
          IntelFlock
        </span>
        <WorkspaceSwitcher
          workspaces={workspaces}
          activeWorkspaceId={activeWorkspaceId}
          compact
        />
      </div>
      <SidebarTrigger
        variant="ghost"
        className="size-7 shrink-0 rounded-md text-muted-foreground"
      />
    </div>
  )
}

/** The footer card. The reference's slot holds onboarding; ours holds the one
 * thing you can start from anywhere, and the illustration band is there to
 * give the column a resting point rather than to decorate. */
function AskAiCard() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <div className="flex flex-col overflow-hidden rounded-xl border border-sidebar-border bg-card group-data-[collapsible=icon]:hidden">
        <div className="surface-hero relative flex h-14 items-center justify-center">
          <span
            aria-hidden
            className="pointer-events-none absolute -top-6 -right-4 size-20 rounded-full bg-white/15 blur-xl"
          />
          <span className="relative flex size-8 items-center justify-center rounded-lg bg-white/15 text-white backdrop-blur-sm">
            <ChatCircleDots weight="fill" className="size-4" />
          </span>
        </div>
        <div className="flex flex-col gap-1 p-3">
          <span className="text-sm leading-5 font-semibold tracking-[-0.01em]">
            Ask the assistant
          </span>
          <p className="text-xs leading-4 text-muted-foreground">
            Get instant answers about any competitor change.
          </p>
          <Button
            size="sm"
            variant="outline"
            className="mt-2 h-8 w-full text-[13px]"
            onClick={() => setOpen(true)}
          >
            Ask now
            <ArrowRight />
          </Button>
        </div>
      </div>
      <AiAssistantDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

const UTILITY_ITEMS = [
  { href: "/account", label: "Settings", icon: Gear, external: false },
  {
    href: "mailto:support@intelflock.com",
    label: "Help and support",
    icon: Lifebuoy,
    external: true,
  },
] as const

export function AppSidebar({
  workspaces,
  activeWorkspaceId,
  badges,
  user,
}: {
  workspaces: SwitchableWorkspace[]
  activeWorkspaceId: string
  /** Counts to hang off nav rows, keyed by href. Only rows with a number
   * waiting on someone get one, so a badge always means "this is yours". */
  badges?: Record<string, number>
  user: {
    email: string
    name?: string | null
    image?: string | null
    role?: WorkspaceRoleName
  }
}) {
  const pathname = usePathname()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 pt-3 pb-2 group-data-[collapsible=icon]:px-1.5">
        <BrandLockup workspaces={workspaces} activeWorkspaceId={activeWorkspaceId} />
        <AppSearch />
      </SidebarHeader>

      <SidebarContent className="gap-0 px-3">
        {NAV_SECTIONS.map((section) => (
          <SidebarGroup key={section.label} className="p-0">
            <SidebarGroupLabel className={SECTION_LABEL_CLASSNAME}>
              {section.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {section.items.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      tooltip={item.label}
                      isActive={!item.external && pathname.startsWith(item.href)}
                      className={NAV_ITEM_CLASSNAME}
                      render={
                        item.external ? (
                          <a href={item.href} />
                        ) : (
                          <Link href={item.href} />
                        )
                      }
                    >
                      <item.icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                    {(badges?.[item.href] ?? item.badge ?? 0) > 0 && (
                      <SidebarMenuBadge>
                        {badges?.[item.href] ?? item.badge}
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="gap-2 px-3 pb-3">
        <AskAiCard />

        {/* Settings and support sit below the card and above the account row,
            where they stay reachable without competing with the real nav. */}
        <SidebarMenu className="gap-0.5">
          {UTILITY_ITEMS.map((item) => (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                tooltip={item.label}
                isActive={!item.external && pathname.startsWith(item.href)}
                className={NAV_ITEM_CLASSNAME}
                render={
                  item.external ? <a href={item.href} /> : <Link href={item.href} />
                }
              >
                <item.icon />
                <span>{item.label}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>

        <SidebarSeparator className="mx-0" />

        <div className="flex items-center gap-1">
          <div className="min-w-0 flex-1">
            <SidebarUserMenu
              userEmail={user.email}
              userName={user.name}
              userImage={user.image}
              role={user.role}
            />
          </div>
          <ThemeToggle className="shrink-0 group-data-[collapsible=icon]:hidden" />
        </div>
      </SidebarFooter>
      {/* The edge strip toggles too, so the sidebar can be reopened by
          clicking where it was rather than hunting for the button. */}
      <SidebarRail />
    </Sidebar>
  )
}
