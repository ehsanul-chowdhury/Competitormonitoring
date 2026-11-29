import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Tones stay inside the brand's blue family rather than spanning the colour
// wheel: an avatar is an identity marker, not a status, and a random hue per
// person would be the loudest thing in an otherwise quiet interface.
const AVATAR_TONES = [
  "bg-brand text-brand-foreground",
  "bg-[#2274BE] text-white",
  "bg-[#184367] text-white",
  "bg-[#5691F4] text-[#0A1020]",
]

export function avatarToneForName(name: string) {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length]
}

export function displayNameFromEmail(email: string): string {
  const localPart = email.split("@")[0] ?? email
  const words = localPart.split(/[._-]+/).filter(Boolean)
  return words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

// Some providers default `name` to the email address; treat that as unset so
// the UI doesn't print the same string twice.
export function resolveDisplayName(
  name: string | null | undefined,
  email: string
): string {
  const trimmed = name?.trim()
  if (trimmed && !trimmed.includes("@")) return trimmed
  return displayNameFromEmail(email)
}

const RELATIVE_TIME_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31536000],
  ["month", 2592000],
  ["week", 604800],
  ["day", 86400],
  ["hour", 3600],
  ["minute", 60],
]

const relativeTimeFormatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" })

const COMPACT_UNITS: [string, number][] = [
  ["y", 31536000],
  ["mo", 2592000],
  ["d", 86400],
  ["h", 3600],
  ["m", 60],
]

/** Terse form for dense rows: "5h ago", "in 6h". */
export function formatCompactRelativeTime(date: Date, now: Date = new Date()): string {
  const diffSeconds = Math.round((date.getTime() - now.getTime()) / 1000)
  const absSeconds = Math.abs(diffSeconds)
  const isPast = diffSeconds < 0

  if (absSeconds < 60) return isPast ? "just now" : "in <1m"

  for (const [unit, secondsInUnit] of COMPACT_UNITS) {
    if (absSeconds >= secondsInUnit) {
      const amount = Math.round(absSeconds / secondsInUnit)
      return isPast ? `${amount}${unit} ago` : `in ${amount}${unit}`
    }
  }
  return isPast ? "just now" : "in <1m"
}

/** A due time in the past means the queue hasn't been drained yet rather than
 * that something failed, so it reads "due now" instead of "4m ago". */
export function formatScanDue(nextScanAt: Date | null, now: Date = new Date()): string {
  if (!nextScanAt) return "queued for the next pass"
  return nextScanAt.getTime() <= now.getTime()
    ? "due now"
    : `due ${formatCompactRelativeTime(nextScanAt, now)}`
}

export function formatRelativeTime(date: Date, now: Date = new Date()): string {
  const diffSeconds = Math.round((date.getTime() - now.getTime()) / 1000)
  const absSeconds = Math.abs(diffSeconds)

  for (const [unit, secondsInUnit] of RELATIVE_TIME_UNITS) {
    if (absSeconds >= secondsInUnit) {
      return relativeTimeFormatter.format(Math.round(diffSeconds / secondsInUnit), unit)
    }
  }
  return relativeTimeFormatter.format(diffSeconds, "second")
}
