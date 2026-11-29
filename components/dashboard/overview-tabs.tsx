"use client"

import { CalendarBlank } from "@phosphor-icons/react/ssr"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

const TABS = [
  { value: "analysis", label: "Analysis" },
  { value: "competitors", label: "Competitors" },
  { value: "activity", label: "Activity" },
] as const

/** The toolbar and the three views under it. The panels are built on the
 * server and handed in, so switching tabs costs nothing and the charts stay
 * out of the client bundle. */
export function OverviewTabs({
  range,
  meta,
  stats,
  analysis,
  competitors,
  activity,
}: {
  range: string
  meta: string
  stats: React.ReactNode
  analysis: React.ReactNode
  competitors: React.ReactNode
  activity: React.ReactNode
}) {
  return (
    <Tabs defaultValue="analysis" className="gap-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {/* A label, not a control: the window is fixed at seven days, and a
            chip that looks pressable but isn't is worse than a plain one. */}
        <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[13px] font-medium text-muted-foreground">
          <CalendarBlank className="size-3.5" />
          {range}
        </span>

        <TabsList>
          {TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="px-3">
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <span className="ml-auto hidden text-[13px] text-muted-foreground sm:inline">
          {meta}
        </span>
      </div>

      {stats}

      <TabsContent value="analysis">{analysis}</TabsContent>
      <TabsContent value="competitors">{competitors}</TabsContent>
      <TabsContent value="activity">{activity}</TabsContent>
    </Tabs>
  )
}
