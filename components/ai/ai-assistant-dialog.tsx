"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowUp, ChatCircleDots, Warning } from "@phosphor-icons/react/ssr"

import { cn } from "@/lib/utils"
import { AssistantMessage, type ChatSource } from "@/components/ai/assistant-message"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"

type ChatMessage = {
  role: "user" | "assistant"
  content: string
  sources?: ChatSource[]
  failed?: boolean
}

function ThinkingDots() {
  return (
    <span className="inline-flex items-center gap-1" aria-label="Thinking">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60"
          style={{ animationDelay: `${i * 140}ms`, animationDuration: "900ms" }}
        />
      ))}
    </span>
  )
}

export function AiAssistantDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState("")
  const [isSending, setIsSending] = useState(false)
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [notConfigured, setNotConfigured] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    })
  }, [messages, isSending])

  // Fetched once per open rather than on mount: the suggestions are built
  // from workspace data, which may have changed since the dialog last ran.
  useEffect(() => {
    if (!open || messages.length > 0) return
    let cancelled = false
    fetch("/api/ai/suggestions")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data.suggestions)) setSuggestions(data.suggestions)
      })
      .catch(() => {
        // The starter chips are optional; the input works without them.
      })
    return () => {
      cancelled = true
    }
  }, [open, messages.length])

  async function send(question?: string) {
    const content = (question ?? input).trim()
    if (!content || isSending) return

    const nextMessages: ChatMessage[] = [...messages, { role: "user", content }]
    setMessages(nextMessages)
    setInput("")
    setIsSending(true)

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.map(({ role, content }) => ({ role, content })),
        }),
      })
      const result = await res.json().catch(() => ({}))

      if (result.configured === false) setNotConfigured(true)

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            result.reply ??
            result.error ??
            "I couldn't answer that one. Try rephrasing it.",
          sources: Array.isArray(result.sources) ? result.sources : [],
          failed: !res.ok,
        },
      ])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "I couldn't reach the server. Check your connection and try again.",
          failed: true,
        },
      ])
    } finally {
      setIsSending(false)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      send()
    }
  }

  function reset() {
    setMessages([])
    setInput("")
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const isEmpty = messages.length === 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-[min(42rem,calc(100svh-4rem))] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
        showCloseButton={false}
      >
        <header className="flex shrink-0 items-center gap-2.5 border-b border-border px-4 py-3">
          <span className="flex size-7 items-center justify-center rounded-md bg-brand-subtle text-brand">
            <ChatCircleDots weight="fill" className="size-4" />
          </span>
          <div className="flex min-w-0 flex-col">
            <DialogTitle className="text-sm leading-5 font-semibold tracking-[-0.224px]">
              Workspace assistant
            </DialogTitle>
            <DialogDescription className="text-xs leading-4 text-muted-foreground">
              Answers from your tracked competitors and detected changes
            </DialogDescription>
          </div>
          <div className="ml-auto flex items-center gap-1">
            {!isEmpty && (
              <Button variant="ghost" size="sm" onClick={reset}>
                New chat
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              aria-label="Close"
            >
              Close
            </Button>
          </div>
        </header>

        {notConfigured && (
          <div className="flex shrink-0 items-start gap-2 border-b border-border bg-muted/50 px-4 py-2.5 text-xs leading-4 text-muted-foreground">
            <Warning className="mt-px size-3.5 shrink-0" />
            <span>
              No AI model is connected yet, so answers are placeholders. Set{" "}
              <code className="rounded bg-muted px-1 font-mono">DEEPSEEK_API_KEY</code> in{" "}
              <code className="rounded bg-muted px-1 font-mono">apps/api/.env</code> to turn
              this on.
            </span>
          </div>
        )}

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4">
          {isEmpty ? (
            <div className="flex h-full flex-col justify-end gap-4">
              <div className="flex flex-col gap-1.5">
                <h2 className="text-2xl leading-8 font-semibold tracking-[-0.025em]">
                  What do you want to know?
                </h2>
                <p className="text-sm text-muted-foreground">
                  I read this workspace&apos;s competitors and every change detected on
                  their pages, and I cite what I use.
                </p>
              </div>

              {suggestions.length > 0 && (
                <div className="flex flex-col items-start gap-1.5">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => send(suggestion)}
                      className="rounded-lg border border-border bg-card px-3 py-2 text-left text-sm font-medium tracking-[-0.014em] transition-colors hover:bg-muted"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {messages.map((message, index) =>
                message.role === "user" ? (
                  <div key={index} className="flex justify-end">
                    <div className="max-w-[80%] rounded-xl bg-muted px-3.5 py-2 text-sm whitespace-pre-wrap">
                      {message.content}
                    </div>
                  </div>
                ) : (
                  <div key={index} className="flex flex-col gap-2.5">
                    <AssistantMessage
                      content={message.content}
                      sources={message.sources ?? []}
                      className={cn(message.failed && "text-destructive")}
                    />
                    {!!message.sources?.length && (
                      <div className="flex flex-col gap-1 border-l-2 border-border pl-3">
                        <span className="text-[11px] font-medium tracking-[-0.224px] text-muted-foreground">
                          Based on
                        </span>
                        {message.sources.map((source) => (
                          <Link
                            key={source.changeId}
                            href={`/competitors/${source.competitorId}`}
                            className="group flex items-start gap-1.5 text-xs leading-4 text-muted-foreground transition-colors hover:text-foreground"
                          >
                            <span className="mt-px shrink-0 font-semibold text-brand">
                              {source.marker}
                            </span>
                            <span className="line-clamp-2">
                              <span className="font-medium text-foreground">
                                {source.competitorName}
                              </span>{" "}
                              · {source.summary}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )
              )}
              {isSending && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <ThinkingDots />
                  Reading your workspace…
                </div>
              )}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-border p-3">
          <div className="flex items-end gap-2 rounded-xl border border-border bg-card p-1.5 focus-within:border-ring">
            <Textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Ask about a competitor, a change, or what to do next…"
              rows={1}
              className="max-h-40 min-h-8 flex-1 resize-none border-0 bg-transparent px-2 py-1.5 text-sm shadow-none focus-visible:border-0 focus-visible:ring-0 md:text-sm dark:bg-transparent"
            />
            <Button
              size="icon-sm"
              className="rounded-lg"
              disabled={!input.trim() || isSending}
              onClick={() => send()}
              aria-label="Send"
            >
              <ArrowUp weight="bold" />
            </Button>
          </div>
          <p className="mt-1.5 px-1 text-[11px] leading-4 text-muted-foreground">
            Enter to send · Shift+Enter for a new line
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
