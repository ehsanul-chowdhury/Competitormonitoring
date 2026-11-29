"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { signUpSchema, type SignUpInput } from "@/lib/validations/auth"
import { signUp } from "@/lib/auth-client"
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
import { rememberAuthMethod } from "@/components/auth/last-auth-method"
import { PasswordInput } from "@/components/auth/password-input"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"

export function SignUpForm() {
  const router = useRouter()
  const [formError, setFormError] = useState<string | null>(null)

  const form = useForm<SignUpInput>({ resolver: zodResolver(signUpSchema) })

  async function onSubmit(values: SignUpInput) {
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

  const isSubmitting = form.formState.isSubmitting

  return (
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

        <Field data-invalid={!!form.formState.errors.name}>
          <FieldLabel htmlFor="name" className="sr-only">
            Full name
          </FieldLabel>
          <Input
            id="name"
            placeholder="Ada Lovelace"
            autoComplete="name"
            aria-invalid={!!form.formState.errors.name}
            className={AUTH_INPUT_CLASSNAME}
            {...form.register("name")}
          />
          <FieldError errors={[form.formState.errors.name]} />
        </Field>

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
            placeholder="At least 8 characters"
            autoComplete="new-password"
            aria-invalid={!!form.formState.errors.password}
            className={AUTH_INPUT_CLASSNAME}
            {...form.register("password")}
          />
          <FieldError errors={[form.formState.errors.password]} />
        </Field>

        <Field data-invalid={!!form.formState.errors.confirmPassword}>
          <FieldLabel htmlFor="confirm-password" className="sr-only">
            Confirm password
          </FieldLabel>
          <PasswordInput
            id="confirm-password"
            placeholder="Re-enter your password"
            autoComplete="new-password"
            aria-invalid={!!form.formState.errors.confirmPassword}
            className={AUTH_INPUT_CLASSNAME}
            {...form.register("confirmPassword")}
          />
          <FieldError errors={[form.formState.errors.confirmPassword]} />
        </Field>

        <Field>
          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className={AUTH_SUBMIT_CLASSNAME}
          >
            {isSubmitting && <Spinner />}
            Create account
          </Button>
        </Field>

        <AuthDivider />

        <Field>
          <GoogleAuthButton label="Sign up with Google" />
        </Field>

        <AuthTermsNotice />
      </FieldGroup>
    </form>
  )
}
