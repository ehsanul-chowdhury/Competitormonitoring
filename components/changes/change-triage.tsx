"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowUDownLeft, CheckCircle, ThumbsDown, ThumbsUp } from "@phosphor-icons/react/ssr"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

export type ChangeFeedback = "useful" | "dismissed" | null

const SETTLED_COPY = {
  useful: {
    label: "Marked useful",
    toast: "Kept as useful",
    description: "It stays in the feed under Useful.",
  },
  dismissed: {
    label: "Dismissed as noise",
    toast: "Dismissed",
    description: "It won't ask for your attention again.",
  },
} as const

/**
 * The one decision a reader makes about a change: was this worth reading. It
 * writes the triage state that decides whether the change keeps appearing in
 * the review queue and on the overview.
 *
 * Dismissing from the review queue removes the card from under the reader, so
 * the undo is also offered in the toast, which outlives the card.
 */
export function ChangeTriage({
  changeId,
  workspaceId,
  feedback,
}: {
  changeId: string
  workspaceId: string
  feedback: ChangeFeedback
}) {
  const router = useRouter()
  const [state, setState] = useState<ChangeFeedback>(feedback)
  const [isSaving, setIsSaving] = useState(false)

  async function save(next: ChangeFeedback) {
    const previous = state
    setState(next)
    setIsSaving(true)

    try {
      const res = await fetch(`/api/changes/${changeId}/feedback`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, feedback: next }),
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        setState(previous)
        toast.error(body.error ?? "Couldn't save that.")
        return
      }

      if (next) {
        toast(SETTLED_COPY[next].toast, {
          description: SETTLED_COPY[next].description,
          action: { label: "Undo", onClick: () => void save(null) },
        })
      }

      router.refresh()
    } catch {
      setState(previous)
      toast.error("Couldn't reach the server.")
    } finally {
      setIsSaving(false)
    }
  }

  if (state) {
    return (
      <div className="flex flex-wrap items-center gap-2 border-t pt-4 text-sm text-muted-foreground">
        <CheckCircle className="size-4 shrink-0" />
        <span>{SETTLED_COPY[state].label}</span>
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto rounded-full"
          onClick={() => void save(null)}
          disabled={isSaving}
        >
          {isSaving ? <Spinner /> : <ArrowUDownLeft />}
          Undo
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-t pt-4">
      {/* Asked as a question so the two buttons read as an answer rather than
          as two more things to do. */}
      <span className="text-sm text-muted-foreground">Was this worth knowing?</span>
      <div className="ml-auto flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          className="rounded-full"
          onClick={() => void save("useful")}
          disabled={isSaving}
        >
          <ThumbsUp />
          Useful
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="rounded-full"
          onClick={() => void save("dismissed")}
          disabled={isSaving}
        >
          <ThumbsDown />
          Not useful
        </Button>
      </div>
    </div>
  )
}
