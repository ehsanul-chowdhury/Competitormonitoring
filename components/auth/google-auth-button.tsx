"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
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
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const lastMethod = useLastAuthMethod()

  async function handleClick() {
    setIsLoading(true)
    rememberAuthMethod("google")
    const { error } = await signIn.social({ provider: "google" })

    // The popup returns here either way, so the spinner has to be cleared on
    // success too — the redirect happens after the session cookie is set.
    setIsLoading(false)
    if (error) {
      toast.error(error.message)
      return
    }

    router.push("/")
    router.refresh()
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
