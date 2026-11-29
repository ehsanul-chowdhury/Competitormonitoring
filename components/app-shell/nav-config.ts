import {
  Bell,
  Plug,
  SquaresFour,
  Target,
  UsersThree,
} from "@phosphor-icons/react/ssr"

export type NavItem = {
  href: string
  label: string
  icon: typeof SquaresFour
  badge?: number
  /** Leaves the app (a mailto, say), so it renders as a plain anchor and
   * never takes the active treatment. */
  external?: boolean
}

export type NavSection = {
  label: string
  items: NavItem[]
}

/** Two groups, both labelled, in the order the work happens: what is being
 * watched, then who it is being watched for. Settings and support are not
 * here — they sit in the footer, under the nav rather than inside it. */
export const NAV_SECTIONS: NavSection[] = [
  {
    label: "Monitoring",
    items: [
      { href: "/dashboard", label: "Overview", icon: SquaresFour },
      { href: "/competitors", label: "Competitors", icon: Target },
      { href: "/notifications", label: "Change feed", icon: Bell },
    ],
  },
  {
    label: "Workspace",
    items: [
      { href: "/team", label: "Team", icon: UsersThree },
      { href: "/integrations", label: "Integrations", icon: Plug },
    ],
  },
]
