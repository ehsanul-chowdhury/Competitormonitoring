"use client"

import { useState } from "react"
import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { emailOnlySchema, type EmailOnlyInput } from "@/lib/validations/auth"
import { emailOtp } from "@/lib/auth-client"
import { AuthDivider } from "@/components/auth/auth-divider"
import { AuthTermsNotice } from "@/components/auth/auth-terms-notice"
import {
  AUTH_HEADING_CLASSNAME,
  AUTH_INPUT_CLASSNAME,
  AUTH_LINK_CLASSNAME,
  AUTH_SUBLINE_CLASSNAME,
  AUTH_SUBMIT_CLASSNAME,
} from "@/components/auth/auth-styles"
import { GoogleAuthButton } from "@/components/auth/google-auth-button"
import { LastUsedBadge } from "@/components/auth/last-used-badge"
import { useLastAuthMethod } from "@/components/auth/last-auth-method"
import { OtpDialog } from "@/components/auth/otp-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"

export function SignUpForm() {
  const [formError, setFormError] = useState<string | null>(null)
  const [otpEmail, setOtpEmail] = useState<string | null>(null)
  const lastMethod = useLastAuthMethod()

  const form = useForm<EmailOnlyInput>({ resolver: zodResolver(emailOnlySchema) })

  async function onSubmit({ email }: EmailOnlyInput) {
    setFormError(null)
    const { error } = await emailOtp.sendVerificationOtp({ email, type: "sign-in" })

    if (error) {
      setFormError(error.message)
      return
    }

    setOtpEmail(email)
  }

  const isSubmitting = form.formState.isSubmitting

  return (
    <>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FieldGroup className="gap-4">
          <div className="flex flex-col gap-1.5">
            <h1 className={AUTH_HEADING_CLASSNAME}>Get started with IntelFlock</h1>
            <p className={AUTH_SUBLINE_CLASSNAME}>
              Already have an account?{" "}
              <Link href="/login" className={AUTH_LINK_CLASSNAME}>
                Sign in
              </Link>
            </p>
          </div>

          {formError && (
            <Alert variant="destructive">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <Field data-invalid={!!form.formState.errors.email}>
            <FieldLabel htmlFor="email" className="sr-only">
              Email address
            </FieldLabel>
            <Input
              id="email"
              type="email"
              placeholder="Enter an email address"
              autoComplete="email"
              aria-invalid={!!form.formState.errors.email}
              className={AUTH_INPUT_CLASSNAME}
              {...form.register("email")}
            />
            <FieldError errors={[form.formState.errors.email]} />
          </Field>

          <Field>
            <div className="relative w-full">
              <LastUsedBadge show={lastMethod === "code"} />
              <Button
                type="submit"
                size="lg"
                disabled={isSubmitting}
                className={AUTH_SUBMIT_CLASSNAME}
              >
                {isSubmitting && <Spinner />}
                Email me a code
              </Button>
            </div>
          </Field>

          <AuthDivider />

          <Field>
            <GoogleAuthButton label="Sign up with Google" />
          </Field>

          <AuthTermsNotice />
        </FieldGroup>
      </form>

      <OtpDialog
        email={otpEmail ?? ""}
        open={!!otpEmail}
        onOpenChange={(open) => !open && setOtpEmail(null)}
      />
    </>
  )
}
