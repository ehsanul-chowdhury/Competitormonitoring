"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { completeGoogleSignIn } from "@/lib/auth-client"
import {
  createGoogleTokenClient,
  loadGoogleIdentityServices,
  type GoogleTokenClient,
} from "@/lib/auth/google-identity"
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
  const [isReady, setIsReady] = useState(false)
  const tokenClientRef = useRef<GoogleTokenClient | null>(null)
  const lastMethod = useLastAuthMethod()

  // Built once per mount so `handleClick` can call `requestAccessToken`
  // synchronously — the popup it opens only survives as a user gesture if
  // nothing async runs between the click and that call.
  useEffect(() => {
    let cancelled = false

    loadGoogleIdentityServices()
      .then(() => {
        if (cancelled) return
        tokenClientRef.current = createGoogleTokenClient({
          onToken: async (accessToken) => {
            const { error } = await completeGoogleSignIn(accessToken)
            if (cancelled) return

            if (error) {
              setIsLoading(false)
              toast.error(error.message)
              return
            }

            router.push("/")
            router.refresh()
          },
          onError: (message) => {
            if (cancelled) return
            setIsLoading(false)
            toast.error(message)
          },
        })
        setIsReady(true)
      })
      .catch(() => {
        if (!cancelled) toast.error("Couldn't load Google sign-in. Check your connection or try email instead.")
      })

    return () => {
      cancelled = true
    }
  }, [router])

  function handleClick() {
    if (!tokenClientRef.current) {
      toast.error("Google sign-in is still loading — try again in a moment.")
      return
    }
    setIsLoading(true)
    rememberAuthMethod("google")
    tokenClientRef.current.requestAccessToken()
  }

  return (
    <div className="relative w-full">
      <LastUsedBadge show={lastMethod === "google"} />
      <Button
        type="button"
        variant="outline"
        size="lg"
        className={AUTH_OAUTH_CLASSNAME}
        disabled={isLoading || !isReady}
        onClick={handleClick}
      >
        {isLoading ? <Spinner /> : <GoogleIcon className="size-5" />}
        {label}
      </Button>
    </div>
  )
}
