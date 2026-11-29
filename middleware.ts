import { NextResponse, type NextRequest } from "next/server"

import { SESSION_COOKIE } from "@/lib/firebase/session-cookie"

const PUBLIC_ROUTES = ["/login", "/signup"]

export function middleware(request: NextRequest) {
  const isPublicRoute = PUBLIC_ROUTES.some((route) =>
    request.nextUrl.pathname.startsWith(route)
  )

  // Presence only. Verifying the cookie needs the Admin SDK, which cannot run
  // in the edge runtime, and every protected route resolves the session
  // properly on the server anyway — this just avoids rendering them to
  // someone who is plainly signed out.
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value)

  if (!isPublicRoute && !hasSession) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|api/auth|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
  ],
}
