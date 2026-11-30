"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { EnvelopeSimple } from "@phosphor-icons/react/ssr"
import { toast } from "sonner"

import { emailOtp } from "@/lib/auth-client"
import { AUTH_SUBMIT_CLASSNAME } from "@/components/auth/auth-styles"
import { CODE_LENGTH } from "@/lib/auth-constants"
import { rememberAuthMethod } from "@/components/auth/last-auth-method"
import { OtpInput } from "@/components/auth/otp-input"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"

const RESEND_COOLDOWN_SECONDS = 30

export function OtpDialog({
  email,
  open,
  onOpenChange,
}: {
  email: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="top-0 left-0 h-dvh w-screen max-w-none translate-x-0 translate-y-0 gap-0 overflow-y-auto rounded-none p-0"
        showCloseButton={false}
      >
        {/* Keyed on the address so reopening for a different one mounts a
         * fresh body. Resetting the code, error and cooldown in an effect
         * instead would leave the previous attempt's state on screen for a
         * render before clearing it. */}
        <OtpDialogBody
          key={email}
          email={email}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}

function OtpDialogBody({
  email,
  onClose,
}: {
  email: string
  onClose: () => void
}) {
  const router = useRouter()
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isVerifying, setIsVerifying] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  async function verify(submitted: string) {
    if (submitted.length !== CODE_LENGTH || isVerifying) return
    setIsVerifying(true)
    setError(null)

    const { error: verifyError } = await emailOtp.verify({ email, otp: submitted })

    if (verifyError) {
      setIsVerifying(false)
      setCode("")
      // The server already phrases these — expired, wrong, out of attempts —
      // so repeating that mapping here would only let the two drift.
      setError(verifyError.message)
      return
    }

    rememberAuthMethod("code")
    router.push("/")
    router.refresh()
  }

  async function resend() {
    if (cooldown > 0 || isResending) return
    setIsResending(true)
    setError(null)

    const { error: resendError } = await emailOtp.sendVerificationOtp({
      email,
      type: "sign-in",
    })

    setIsResending(false)
    if (resendError) {
      toast.error(resendError.message ?? "We couldn't send another code.")
      return
    }

    setCode("")
    setCooldown(RESEND_COOLDOWN_SECONDS)
    toast.success("New code sent.")
  }

  return (
    <>
      <div className="flex min-h-full flex-col items-center justify-center gap-8 p-7">
        <span className="flex size-16 items-center justify-center rounded-2xl border border-border bg-background shadow-sm">
          <EnvelopeSimple className="size-7" />
        </span>

        <div className="flex w-full max-w-sm flex-col gap-5">
          <div className="flex flex-col gap-1.5 text-center">
            <DialogTitle className="text-2xl leading-8 font-medium tracking-[-0.025em]">
              Check your email
            </DialogTitle>
            <DialogDescription className="text-sm leading-5 font-medium tracking-[-0.025em] text-muted-foreground">
              We sent a {CODE_LENGTH}-digit code to{" "}
              <span className="font-medium text-foreground">{email}</span>
            </DialogDescription>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <OtpInput
            value={code}
            onChange={setCode}
            onComplete={verify}
            disabled={isVerifying}
            invalid={!!error}
          />

          <Button
            size="lg"
            className={AUTH_SUBMIT_CLASSNAME}
            disabled={code.length !== CODE_LENGTH || isVerifying}
            onClick={() => verify(code)}
          >
            {isVerifying && <Spinner />}
            Continue
          </Button>

          <p className="text-center text-sm text-muted-foreground">
            Didn&apos;t get it?{" "}
            <button
              type="button"
              onClick={resend}
              disabled={cooldown > 0 || isResending}
              className="font-medium text-foreground underline underline-offset-4 transition-colors hover:text-foreground/70 disabled:no-underline disabled:opacity-50"
            >
              {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
            </button>
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-4 right-4 flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <svg
          viewBox="0 0 16 16"
          className="size-4"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 4l8 8M12 4l-8 8"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </>
  )
}
