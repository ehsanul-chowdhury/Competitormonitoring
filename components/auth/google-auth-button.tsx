"use client"

import { useState } from "react"
import { toast } from "sonner"

import { signIn } from "@/lib/auth-client"
import { AUTH_OAUTH_CLASSNAME } from "@/components/auth/auth-styles"
import { GoogleIcon } from "@/components/auth/google-icon"
import { LastUsedBadge } from "@/components/auth/last-used-badge"
import { rememberAuthMethod, useLastAuthMethod } from "@/components/auth/last-auth-method"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

export function GoogleAuthButton({
  label = "Continue with Google",
}: {
  label?: string
}) {
  const [isLoading, setIsLoading] = useState(false)
  const lastMethod = useLastAuthMethod()

  async function handleClick() {
    setIsLoading(true)
    rememberAuthMethod("google")
    const { error } = await signIn.social({ provider: "google", callbackURL: "/" })
    // A successful call navigates away via redirect, so only the failure
    // path ever reaches this line, reset the spinner and say what happened
    // rather than leaving the button stuck mid-click.
    if (error) {
      setIsLoading(false)
      toast.error("Google sign-in isn't set up yet. Try email instead.")
    }
  }

  return (
    <div className="relative w-full">
      <LastUsedBadge show={lastMethod === "google"} />
      <Button
        type="button"
        variant="outline"
        size="lg"
        className={AUTH_OAUTH_CLASSNAME}
        disabled={isLoading}
        onClick={handleClick}
      >
        {isLoading ? <Spinner /> : <GoogleIcon className="size-5" />}
        {label}
      </Button>
    </div>
  )
}
