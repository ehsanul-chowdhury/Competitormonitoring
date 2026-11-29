/** Local-development sign-in code.
 *
 * While developing, every address accepts this one code instead of the random
 * one that would otherwise be mailed. That covers both halves of the flow:
 * signing back into an existing account, and creating a new one by entering
 * an address that does not exist yet.
 *
 * This is a published credential, so the gate is the build mode itself: a
 * production build issues a random code for every address, and there is no
 * environment variable that can turn this back on there. Nothing here relaxes
 * the rate limit or the five-attempt cap.
 */
export const DEV_OTP_CODE = "88641"

const PRODUCTION_OTP_LENGTH = 6

export function isDevOtpEnabled(): boolean {
  return process.env.NODE_ENV !== "production"
}

/**
 * How many boxes the code input renders, and how many digits the server
 * generates. These have to be the same number or the demo code cannot be
 * typed in: the input only reports a code once every box is filled, so a
 * five-digit code in a six-box field leaves Continue disabled forever.
 *
 * Deriving it from DEV_OTP_CODE means changing that constant is the only
 * edit needed to change the code, whatever its length.
 */
export const OTP_LENGTH = isDevOtpEnabled()
  ? DEV_OTP_CODE.length
  : PRODUCTION_OTP_LENGTH
