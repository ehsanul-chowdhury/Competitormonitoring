"use client"

import { useState } from "react"
import { ChatCircleDots } from "@phosphor-icons/react/ssr"

import { AiAssistantDialog } from "@/components/ai/ai-assistant-dialog"
import { Button } from "@/components/ui/button"

/** The only interactive part of the insight card, split out so the card
 * itself can stay on the server and keep passing icon components around. */
export function AskAssistantButton() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button
        size="sm"
        className="bg-brand-subtle text-brand hover:bg-brand-subtle/70"
        onClick={() => setOpen(true)}
      >
        <ChatCircleDots weight="fill" />
        Ask the assistant
      </Button>
      <AiAssistantDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
