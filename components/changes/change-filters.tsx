"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useState } from "react"

import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PAGE_CATEGORIES, PAGE_CATEGORY_LABELS } from "@/lib/page-categories"

const CATEGORY_OPTIONS = [
  { value: "all", label: "All categories" },
  ...PAGE_CATEGORIES.map((value) => ({ value, label: PAGE_CATEGORY_LABELS[value] })),
]

const PRIORITY_OPTIONS = [
  { value: "all", label: "All priorities" },
  { value: "critical", label: "Critical" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
]

export type FeedCounts = {
  review: number
  useful: number
  dismissed: number
  all: number
}

/** Review leads because it is the only bucket with work left in it, and it is
 * the one the feed opens on. */
const STATUS_TABS: { value: keyof FeedCounts; label: string }[] = [
  { value: "review", label: "Needs review" },
  { value: "useful", label: "Useful" },
  { value: "dismissed", label: "Dismissed" },
  { value: "all", label: "All" },
]

export function ChangeFilters({
  competitors,
  counts,
  status,
}: {
  competitors: { id: string; name: string }[]
  counts: FeedCounts
  status: keyof FeedCounts
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [query, setQuery] = useState(searchParams.get("q") ?? "")

  function updateParam(key: string, value: string | null) {
    const params = new URLSearchParams(searchParams.toString())
    if (value && value !== "all") {
      params.set(key, value)
    } else {
      params.delete(key)
    }
    params.delete("page")
    router.push(`/notifications?${params.toString()}`)
  }

  // "all" is a real bucket here rather than the absence of a filter, so it
  // has to survive in the URL — the generic helper above would strip it, and
  // the feed would snap back to the review queue.
  function updateStatus(value: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (value === "review") {
      params.delete("status")
    } else {
      params.set("status", value)
    }
    params.delete("page")
    router.push(`/notifications?${params.toString()}`)
  }

  return (
    <div className="flex flex-col gap-3">
      <Tabs value={status} onValueChange={updateStatus}>
        <TabsList>
          {STATUS_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="gap-1.5">
              {tab.label}
              {/* The count is the reason to pick a tab, so it travels with the
                  label instead of being discoverable only after a click. */}
              <span
                className={cn(
                  "text-xs tabular-nums",
                  status === tab.value ? "text-muted-foreground" : "text-muted-foreground/70"
                )}
              >
                {counts[tab.value]}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="Search changes…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") updateParam("q", query)
          }}
          onBlur={() => updateParam("q", query)}
          className="max-w-xs bg-card"
        />
        <Select
          value={searchParams.get("competitor_id") ?? "all"}
          onValueChange={(value) => updateParam("competitor_id", value)}
        >
          <SelectTrigger className="bg-card">
            <SelectValue>
              {(value: string) =>
                value === "all"
                  ? "All competitors"
                  : (competitors.find((c) => c.id === value)?.name ?? "All competitors")
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All competitors</SelectItem>
            {competitors.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={searchParams.get("category") ?? "all"}
          onValueChange={(value) => updateParam("category", value)}
        >
          <SelectTrigger className="bg-card">
            <SelectValue>
              {(value: string) =>
                CATEGORY_OPTIONS.find((o) => o.value === value)?.label ?? "All categories"
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {CATEGORY_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={searchParams.get("priority") ?? "all"}
          onValueChange={(value) => updateParam("priority", value)}
        >
          <SelectTrigger className="bg-card">
            <SelectValue>
              {(value: string) =>
                PRIORITY_OPTIONS.find((o) => o.value === value)?.label ?? "All priorities"
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {PRIORITY_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
