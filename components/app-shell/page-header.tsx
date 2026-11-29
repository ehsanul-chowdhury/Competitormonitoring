import Link from "next/link"
import { CaretLeft } from "@phosphor-icons/react/ssr"

import { NotificationsBellSlot } from "@/components/app-shell/notifications-bell-slot"
import { SidebarTrigger } from "@/components/ui/sidebar"

/** One header shape for every page under the shell: an icon tile, the page
 * name, and the scope that name is true for, all on one line; on the right,
 * whatever the page lets you do. It stays a single compact row because the
 * content under it is the page — a banner-sized title would push the first
 * card below the fold for no information gained.
 *
 * There is no bar above it, so this row also carries the shell's own
 * controls: the collapse trigger on small screens and the bell. */
export function PageHeader({
  icon: Icon,
  title,
  /** The scope the title is true for — "Last 7 days", a domain, a count.
   * Sits beside the title, quiet, because it qualifies rather than adds. */
  meta,
  /** A supporting line under the row. Only for pages where the title alone
   * leaves a real question open; most pages answer it with `meta`. */
  description,
  /** Where the caret goes on a detail page. The parent list, always. */
  back,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  meta?: React.ReactNode
  description?: React.ReactNode
  back?: { href: string; label: string }
  action?: React.ReactNode
}) {
  return (
    <header className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <SidebarTrigger variant="ghost" className="-ml-1 shrink-0 md:hidden" />

          {/* The glyph sits bare beside the title rather than in a tile: it
              is labelling the heading, not acting as a second object in the
              row, and a tile here competes with the buttons opposite. */}
          {back ? (
            <Link
              href={back.href}
              aria-label={`Back to ${back.label}`}
              className="flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <CaretLeft className="size-[18px]" />
            </Link>
          ) : (
            <Icon className="size-[18px] shrink-0 text-foreground" />
          )}

          <h1 className="truncate text-xl leading-7 font-semibold tracking-[-0.022em]">
            {title}
          </h1>
          {meta && (
            <span className="shrink-0 text-[13px] text-muted-foreground">{meta}</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {action}
          <NotificationsBellSlot />
        </div>
      </div>

      {description && (
        <p className="max-w-[68ch] pl-[26px] text-[13px] leading-5 text-muted-foreground">
          {description}
        </p>
      )}
    </header>
  )
}
