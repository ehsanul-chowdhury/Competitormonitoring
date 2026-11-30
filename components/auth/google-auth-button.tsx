"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { completeRedirectSignIn, signIn } from "@/lib/auth-client"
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

  // The browser leaves for Google's sign-in page and lands back on this same
  // page, so picking up the result is something every mount has to check for
  // — most of the time it is an ordinary load and resolves to nothing.
  useEffect(() => {
    let cancelled = false

    async function resume() {
      setIsLoading(true)
      const { error, signedIn } = await completeRedirectSignIn()
      if (cancelled) return

      if (error) {
        setIsLoading(false)
        toast.error(error.message)
        return
      }
      if (!signedIn) {
        setIsLoading(false)
        return
      }

      router.push("/")
      router.refresh()
    }

    void resume()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleClick() {
    setIsLoading(true)
    rememberAuthMethod("google")
    const { error } = await signIn.social({ provider: "google" })

    // Only reached when the redirect itself could not start — on success the
    // page navigates away before this would run.
    if (error) {
      setIsLoading(false)
      toast.error(error.message)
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
