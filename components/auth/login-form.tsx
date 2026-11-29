"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { signInSchema, type SignInInput } from "@/lib/validations/auth"
import { signIn } from "@/lib/auth-client"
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
import {
  rememberAuthMethod,
  useLastAuthMethod,
} from "@/components/auth/last-auth-method"
import { PasswordInput } from "@/components/auth/password-input"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"

export function LoginForm() {
  const router = useRouter()
  const [formError, setFormError] = useState<string | null>(null)
  const lastMethod = useLastAuthMethod()

  const form = useForm<SignInInput>({ resolver: zodResolver(signInSchema) })

  async function onSubmit(values: SignInInput) {
    setFormError(null)
    const { error } = await signIn.email(values)

    if (error) {
      setFormError(
        error.code === "INVALID_EMAIL_OR_PASSWORD"
          ? "Incorrect email or password."
          : (error.message ?? "Something went wrong.")
      )
      return
    }

    rememberAuthMethod("password")
    router.push("/")
    router.refresh()
  }

  const isSubmitting = form.formState.isSubmitting

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup className="gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className={AUTH_HEADING_CLASSNAME}>Welcome back</h1>
          <p className={AUTH_SUBLINE_CLASSNAME}>
            Don&apos;t have an account?{" "}
            <Link href="/signup" className={AUTH_LINK_CLASSNAME}>
              Create one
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

        <Field data-invalid={!!form.formState.errors.password}>
          <FieldLabel htmlFor="password" className="sr-only">
            Password
          </FieldLabel>
          <PasswordInput
            id="password"
            placeholder="Enter your password"
            autoComplete="current-password"
            aria-invalid={!!form.formState.errors.password}
            className={AUTH_INPUT_CLASSNAME}
            {...form.register("password")}
          />
          <FieldError errors={[form.formState.errors.password]} />
        </Field>

        <Field>
          <div className="relative w-full">
            <LastUsedBadge show={lastMethod === "password"} />
            <Button
              type="submit"
              size="lg"
              disabled={isSubmitting}
              className={AUTH_SUBMIT_CLASSNAME}
            >
              {isSubmitting && <Spinner />}
              Login
            </Button>
          </div>
        </Field>

        <AuthDivider />

        <Field>
          <GoogleAuthButton />
        </Field>

        <AuthTermsNotice />
      </FieldGroup>
    </form>
  )
}
