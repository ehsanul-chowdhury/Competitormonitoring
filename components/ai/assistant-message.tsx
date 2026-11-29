"use client"

import { Fragment } from "react"
import Link from "next/link"

import { cn } from "@/lib/utils"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

export type ChatSource = {
  marker: number
  changeId: string
  competitorId: string
  competitorName: string
  summary: string
  priority: string
}

/** Deliberately not a markdown parser. The model is asked for short
 * paragraphs, bullets and bracket citations, so this handles exactly that
 * and renders anything else as plain text — which fails readably rather
 * than leaving stray asterisks on screen. */
function renderInline(text: string, sources: ChatSource[], keyPrefix: string) {
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[\d{1,2}\])/g
  const parts = text.split(pattern).filter(Boolean)

  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`

    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={key} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      )
    }

    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={key} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
          {part.slice(1, -1)}
        </code>
      )
    }

    const citation = part.match(/^\[(\d{1,2})\]$/)
    if (citation) {
      const source = sources.find((s) => s.marker === Number(citation[1]))
      if (!source) return <Fragment key={key}>{part}</Fragment>

      return (
        <Tooltip key={key}>
          <TooltipTrigger
            render={
              <Link
                href={`/competitors/${source.competitorId}`}
                className="mx-0.5 inline-flex size-4 translate-y-[-1px] items-center justify-center rounded bg-brand-subtle align-middle text-[10px] font-semibold text-brand no-underline transition-colors hover:bg-brand hover:text-brand-foreground"
              />
            }
          >
            {source.marker}
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <span className="font-semibold">{source.competitorName}</span> · {source.summary}
          </TooltipContent>
        </Tooltip>
      )
    }

    return <Fragment key={key}>{part}</Fragment>
  })
}

export function AssistantMessage({
  content,
  sources,
  className,
}: {
  content: string
  sources: ChatSource[]
  className?: string
}) {
  const lines = content.split("\n")
  const blocks: React.ReactNode[] = []
  let listBuffer: { text: string; ordered: boolean }[] = []

  function flushList(key: string) {
    if (!listBuffer.length) return
    const ordered = listBuffer[0].ordered
    const ListTag = ordered ? "ol" : "ul"
    blocks.push(
      <ListTag
        key={key}
        className={cn(
          "my-1.5 flex flex-col gap-1 pl-5",
          ordered ? "list-decimal" : "list-disc"
        )}
      >
        {listBuffer.map((item, index) => (
          <li key={index} className="pl-0.5">
            {renderInline(item.text, sources, `${key}-${index}`)}
          </li>
        ))}
      </ListTag>
    )
    listBuffer = []
  }

  lines.forEach((line, index) => {
    const bullet = line.match(/^\s*[-*]\s+(.*)$/)
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/)

    if (bullet) {
      listBuffer.push({ text: bullet[1], ordered: false })
      return
    }
    if (numbered) {
      listBuffer.push({ text: numbered[1], ordered: true })
      return
    }

    flushList(`list-${index}`)

    if (line.trim()) {
      blocks.push(
        <p key={`p-${index}`} className="my-1.5 first:mt-0 last:mb-0">
          {renderInline(line, sources, `p-${index}`)}
        </p>
      )
    }
  })
  flushList("list-end")

  return <div className={cn("text-sm leading-relaxed", className)}>{blocks}</div>
}
