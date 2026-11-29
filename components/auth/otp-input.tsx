"use client"

import { useRef } from "react"

import { cn } from "@/lib/utils"
import { CODE_LENGTH } from "@/lib/auth-constants"

const DIGIT_COUNT = CODE_LENGTH

/** Six boxes that behave like one field. People paste codes as often as they
 * type them, and they correct themselves mid-entry, so backspace walks
 * backwards and a paste anywhere fills the whole row rather than dropping
 * five of the six characters into one box. */
export function OtpInput({
  value,
  onChange,
  onComplete,
  disabled,
  invalid,
}: {
  value: string
  onChange: (value: string) => void
  onComplete?: (value: string) => void
  disabled?: boolean
  invalid?: boolean
}) {
  const inputs = useRef<(HTMLInputElement | null)[]>([])

  function focusAt(index: number) {
    inputs.current[Math.min(Math.max(index, 0), DIGIT_COUNT - 1)]?.focus()
  }

  function commit(next: string, caret: number) {
    onChange(next)
    focusAt(caret)
    if (next.length === DIGIT_COUNT) onComplete?.(next)
  }

  function handleChange(index: number, raw: string) {
    const digits = raw.replace(/\D/g, "")
    if (!digits) return

    // Typing into a full box replaces that digit; pasting spills forward over
    // however many boxes the pasted code covers.
    const chars = value.padEnd(DIGIT_COUNT, " ").split("")
    for (let offset = 0; offset < digits.length && index + offset < DIGIT_COUNT; offset += 1) {
      chars[index + offset] = digits[offset]
    }

    const next = chars.join("").trimEnd().slice(0, DIGIT_COUNT)
    commit(next, index + digits.length)
  }

  function handleKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      event.preventDefault()
      // An empty box sends the delete to the previous one, so holding
      // backspace clears the row instead of stalling on the first gap.
      const target = value[index] ? index : index - 1
      if (target < 0) return
      const chars = value.padEnd(DIGIT_COUNT, " ").split("")
      chars[target] = " "
      commit(chars.join("").trimEnd(), target)
      return
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault()
      focusAt(index - 1)
    }
    if (event.key === "ArrowRight") {
      event.preventDefault()
      focusAt(index + 1)
    }
  }

  return (
    <div className="flex justify-center gap-2.5" role="group" aria-label="Verification code">
      {Array.from({ length: DIGIT_COUNT }, (_, index) => (
        <input
          key={index}
          ref={(node) => {
            inputs.current[index] = node
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={DIGIT_COUNT}
          disabled={disabled}
          aria-label={`Digit ${index + 1}`}
          aria-invalid={invalid}
          value={value[index] ?? ""}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onFocus={(event) => event.target.select()}
          className={cn(
            "size-11 rounded-md border bg-muted text-center text-lg font-medium tabular-nums shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition-colors outline-none",
            "focus-visible:border-foreground focus-visible:bg-background focus-visible:ring-3 focus-visible:ring-ring/30",
            "disabled:opacity-50",
            invalid ? "border-destructive" : "border-border"
          )}
        />
      ))}
    </div>
  )
}
