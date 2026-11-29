import type { Metadata } from "next"
import { GeistMono } from "geist/font/mono"
import { GeistSans } from "geist/font/sans"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: {
    default: "IntelFlock: Competitor intelligence, automated",
    template: "%s · IntelFlock",
  },
  description:
    "IntelFlock watches your competitors' pricing, product, and positioning pages and tells you what changed, why it matters, and what to do next.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("antialiased font-sans", GeistSans.variable, GeistMono.variable)}
    >
      {/* Extensions such as Grammarly and password managers write their own
       * attributes onto <body> before React hydrates, which React then
       * reports as a mismatch it cannot patch. Nothing we render here is
       * environment-dependent, so the warning is only ever about those. */}
      <body suppressHydrationWarning>
        <ThemeProvider>
          <TooltipProvider delay={200}>
            {children}
            <Toaster />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
