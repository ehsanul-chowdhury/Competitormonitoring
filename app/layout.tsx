import type { Metadata } from "next"
import { GeistMono } from "geist/font/mono"
import { GeistSans } from "geist/font/sans"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { FIREBASE_CONFIG_GLOBAL, firebaseWebConfig } from "@/lib/firebase/config"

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
        {/* Firebase's browser configuration, read from the environment at
            render. It cannot be inlined at build time because the image is
            built before the platform supplies these, and none of it is
            secret — it names the project rather than granting anything. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `window.${FIREBASE_CONFIG_GLOBAL}=${JSON.stringify(firebaseWebConfig())}`,
          }}
        />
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
