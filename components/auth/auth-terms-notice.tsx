import Link from "next/link"

import { AUTH_TERMS_CLASSNAME } from "@/components/auth/auth-styles"

export function AuthTermsNotice() {
  return (
    <p className={AUTH_TERMS_CLASSNAME}>
      By continuing, you agree to our{" "}
      <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">
        Terms
      </Link>{" "}
      and{" "}
      <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">
        Privacy Policy
      </Link>
    </p>
  )
}
