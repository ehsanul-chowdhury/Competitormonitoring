import Link from "next/link"

import { ThemeToggle } from "@/components/app-shell/theme-toggle"
import { AuthVisualPanel } from "@/components/auth/auth-visual-panel"
import { AUTH_FORM_WIDTH } from "@/components/auth/auth-styles"
import { LogoMark } from "@/components/brand/logo-mark"
import { cn } from "@/lib/utils"

/** Split screen, exactly half and half above the large breakpoint. The logo
 * is pinned to the top of the column while the form sits vertically centred
 * in what is left, and both share one 448px container so they hang off the
 * same left edge. */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="relative flex flex-col bg-[var(--auth-surface)] px-6 py-12 sm:px-8">
        <div className="absolute top-6 right-6">
          <ThemeToggle />
        </div>

        <div className={cn("mx-auto w-full", AUTH_FORM_WIDTH)}>
          <Link href="/" className="inline-flex items-center gap-2">
            <span className="surface-hero flex size-9 items-center justify-center rounded-xl text-white shadow-card">
              <LogoMark className="size-5" />
            </span>
            <span className="text-base leading-6 font-medium tracking-[-0.014em]">
              IntelFlock
            </span>
          </Link>
        </div>

        <div className={cn("mx-auto flex w-full flex-1 items-center", AUTH_FORM_WIDTH)}>
          <div className="w-full py-10">{children}</div>
        </div>
      </div>

      <AuthVisualPanel />
    </div>
  )
}
