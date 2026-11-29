"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import {
  emailOnlySchema,
  signUpSchema,
  type EmailOnlyInput,
  type SignUpInput,
} from "@/lib/validations/auth"
import { emailOtp, signUp } from "@/lib/auth-client"
import { AuthDivider } from "@/components/auth/auth-divider"
import { AuthTermsNotice } from "@/components/auth/auth-terms-notice"
import {
  AUTH_HEADING_CLASSNAME,
  AUTH_INPUT_CLASSNAME,
  AUTH_LINK_CLASSNAME,
  AUTH_SUBLINE_CLASSNAME,
  AUTH_SUBMIT_CLASSNAME,
  AUTH_TEXT_ACTION_CLASSNAME,
} from "@/components/auth/auth-styles"
import { GoogleAuthButton } from "@/components/auth/google-auth-button"
import { LastUsedBadge } from "@/components/auth/last-used-badge"
import {
  rememberAuthMethod,
  useLastAuthMethod,
} from "@/components/auth/last-auth-method"
import { OtpDialog } from "@/components/auth/otp-dialog"
import { PasswordInput } from "@/components/auth/password-input"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"

export function SignUpForm() {
  const router = useRouter()
  const [mode, setMode] = useState<"code" | "password">("code")
  const [formError, setFormError] = useState<string | null>(null)
  const [otpEmail, setOtpEmail] = useState<string | null>(null)
  const lastMethod = useLastAuthMethod()

  const codeForm = useForm<EmailOnlyInput>({ resolver: zodResolver(emailOnlySchema) })
  const passwordForm = useForm<SignUpInput>({ resolver: zodResolver(signUpSchema) })

  async function onRequestCode({ email }: EmailOnlyInput) {
    setFormError(null)
    const { error } = await emailOtp.sendVerificationOtp({ email, type: "sign-in" })

    if (error) {
      setFormError(error.message ?? "We couldn't send a code to that address.")
      return
    }

    setOtpEmail(email)
  }

  async function onPasswordSubmit(values: SignUpInput) {
    setFormError(null)
    const { error } = await signUp.email({
      email: values.email,
      password: values.password,
      name: values.name,
    })

    if (error) {
      setFormError(error.message ?? "Something went wrong.")
      return
    }

    rememberAuthMethod("password")
    router.push("/")
    router.refresh()
  }

  function switchMode(next: "code" | "password") {
    setFormError(null)
    setMode(next)
  }

  const isSubmitting =
    mode === "code"
      ? codeForm.formState.isSubmitting
      : passwordForm.formState.isSubmitting

  return (
    <>
      <form
        onSubmit={
          mode === "code"
            ? codeForm.handleSubmit(onRequestCode)
            : passwordForm.handleSubmit(onPasswordSubmit)
        }
        noValidate
      >
        <FieldGroup className="gap-4">
          <div className="flex flex-col gap-1.5">
            <h1 className={AUTH_HEADING_CLASSNAME}>
              Get started with IntelFlock
            </h1>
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

          {mode === "code" ? (
            <Field data-invalid={!!codeForm.formState.errors.email}>
              <FieldLabel htmlFor="email" className="sr-only">
                Email address
              </FieldLabel>
              <Input
                id="email"
                type="email"
                placeholder="Enter an email address"
                autoComplete="email"
                aria-invalid={!!codeForm.formState.errors.email}
                className={AUTH_INPUT_CLASSNAME}
                {...codeForm.register("email")}
              />
              <FieldError errors={[codeForm.formState.errors.email]} />
            </Field>
          ) : (
            <>
              <Field data-invalid={!!passwordForm.formState.errors.name}>
                <FieldLabel htmlFor="name" className="sr-only">
                  Name
                </FieldLabel>
                <Input
                  id="name"
                  placeholder="Ada Lovelace"
                  autoComplete="name"
                  aria-invalid={!!passwordForm.formState.errors.name}
                  className={AUTH_INPUT_CLASSNAME}
                  {...passwordForm.register("name")}
                />
                <FieldError errors={[passwordForm.formState.errors.name]} />
              </Field>

              <Field data-invalid={!!passwordForm.formState.errors.email}>
                <FieldLabel htmlFor="password-email" className="sr-only">
                  Email address
                </FieldLabel>
                <Input
                  id="password-email"
                  type="email"
                  placeholder="Enter an email address"
                  autoComplete="email"
                  aria-invalid={!!passwordForm.formState.errors.email}
                  className={AUTH_INPUT_CLASSNAME}
                  {...passwordForm.register("email")}
                />
                <FieldError errors={[passwordForm.formState.errors.email]} />
              </Field>

              <Field data-invalid={!!passwordForm.formState.errors.password}>
                <FieldLabel htmlFor="password" className="sr-only">
                  Password
                </FieldLabel>
                <PasswordInput
                  id="password"
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  aria-invalid={!!passwordForm.formState.errors.password}
                  className={AUTH_INPUT_CLASSNAME}
                  {...passwordForm.register("password")}
                />
                <FieldError errors={[passwordForm.formState.errors.password]} />
              </Field>

              <Field data-invalid={!!passwordForm.formState.errors.confirmPassword}>
                <FieldLabel htmlFor="confirm-password" className="sr-only">
                  Confirm password
                </FieldLabel>
                <PasswordInput
                  id="confirm-password"
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  aria-invalid={!!passwordForm.formState.errors.confirmPassword}
                  className={AUTH_INPUT_CLASSNAME}
                  {...passwordForm.register("confirmPassword")}
                />
                <FieldError errors={[passwordForm.formState.errors.confirmPassword]} />
              </Field>
            </>
          )}

          <Field>
            <div className="relative w-full">
              <LastUsedBadge show={mode === "code" && lastMethod === "code"} />
              <Button
                type="submit"
                size="lg"
                disabled={isSubmitting}
                className={AUTH_SUBMIT_CLASSNAME}
              >
                {isSubmitting && <Spinner />}
                Create account
              </Button>
            </div>
          </Field>

          <AuthDivider />

          <Field>
            <GoogleAuthButton />
          </Field>

          <button
            type="button"
            onClick={() => switchMode(mode === "code" ? "password" : "code")}
            className={AUTH_TEXT_ACTION_CLASSNAME}
          >
            {mode === "code" ? "More sign-up options" : "Email me a code instead"}
          </button>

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
