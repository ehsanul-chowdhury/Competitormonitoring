import { afterEach, describe, expect, it } from "vitest"

import { DEV_OTP_CODE, OTP_LENGTH, isDevOtpEnabled } from "./dev-auth"

const originalNodeEnv = process.env.NODE_ENV

function setNodeEnv(value: string | undefined) {
  // NODE_ENV is readonly in the ambient Node types, which is the right
  // default everywhere except a test that exists to vary it.
  const env = process.env as Record<string, string | undefined>
  if (value === undefined) delete env.NODE_ENV
  else env.NODE_ENV = value
}

afterEach(() => {
  setNodeEnv(originalNodeEnv)
})

describe("dev sign-in code", () => {
  it("is published, so the gate is the only thing protecting it", () => {
    expect(DEV_OTP_CODE).toBe("88641")
  })

  // The input only reports a code once every box is filled, so a code that
  // is not exactly OTP_LENGTH digits can never be submitted from the UI.
  it("is exactly as long as the code input expects", () => {
    expect(DEV_OTP_CODE).toHaveLength(OTP_LENGTH)
    expect(DEV_OTP_CODE).toMatch(/^\d+$/)
  })

  it("is off in a production build", () => {
    setNodeEnv("production")
    expect(isDevOtpEnabled()).toBe(false)
  })

  it("is on while developing", () => {
    setNodeEnv("development")
    expect(isDevOtpEnabled()).toBe(true)
  })

  it("is on under test, which is how the suite can exercise sign-in", () => {
    setNodeEnv("test")
    expect(isDevOtpEnabled()).toBe(true)
  })

  // The gate reads the build mode and nothing else. If someone later adds an
  // env flag that re-enables it, this fails and says so.
  it("cannot be switched back on in production by any environment variable", () => {
    setNodeEnv("production")
    process.env.DEV_OTP_ENABLED = "true"
    process.env.DEV_AUTO_LOGIN_EMAIL = "someone@example.com"

    expect(isDevOtpEnabled()).toBe(false)

    delete process.env.DEV_OTP_ENABLED
    delete process.env.DEV_AUTO_LOGIN_EMAIL
  })
})
