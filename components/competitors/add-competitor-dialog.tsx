"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Check, Plus } from "@phosphor-icons/react/ssr"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"

import {
  createCompetitorWithPageSchema,
  PAGE_CATEGORIES,
  SCAN_INTERVAL_OPTIONS,
  type CreateCompetitorWithPageInput,
} from "@/lib/validations/competitor"
import { PAGE_CATEGORY_LABELS } from "@/lib/page-categories"
import { DiscoverPagesPanel } from "@/components/competitors/discover-pages-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"

export function AddCompetitorDialog({
  workspaceId,
  trigger,
}: {
  workspaceId: string
  trigger?: React.ReactElement
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [createdCompetitor, setCreatedCompetitor] = useState<{
    id: string
    name: string
  } | null>(null)
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateCompetitorWithPageInput>({
    resolver: zodResolver(createCompetitorWithPageSchema),
    defaultValues: { pageCategory: "other", scanIntervalMinutes: 720 },
  })

  function resetAll() {
    reset()
    setFormError(null)
    setCreatedCompetitor(null)
  }

  async function onSubmit(values: CreateCompetitorWithPageInput) {
    setFormError(null)
    const { pageUrl, pageCategory, scanIntervalMinutes, ...competitor } = values
    const res = await fetch("/api/competitors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId, ...competitor }),
    })
    const data = await res.json().catch(() => ({}))

    if (!res.ok) {
      setFormError(data.error ?? "Something went wrong.")
      return
    }

    if (pageUrl) {
      const pageRes = await fetch("/api/tracked-pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          competitorId: data.id,
          url: pageUrl,
          category: pageCategory,
          scanIntervalMinutes,
        }),
      })
      if (!pageRes.ok) {
        const pageResult = await pageRes.json().catch(() => ({}))
        toast.error(pageResult.error ?? "Competitor added, but the page couldn't be tracked.")
      }
    }

    router.refresh()
    setCreatedCompetitor(data)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) resetAll()
      }}
    >
      {/* Both the default trigger and every caller-supplied one render a real
          <button>, so the trigger stays native: telling Base UI otherwise
          makes it add role="button" on top of one that already has it. */}
      <DialogTrigger
        render={
          trigger ?? (
            <Button className="rounded-full">
              <Plus />
              Add competitor
            </Button>
          )
        }
      />
      <DialogContent className={createdCompetitor ? "sm:max-w-lg" : undefined}>
        {!createdCompetitor ? (
          <>
            <DialogHeader>
              <DialogTitle>Add a competitor</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit(onSubmit)} noValidate>
              <FieldGroup>
                {formError && (
                  <Alert variant="destructive">
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                )}
                <Field data-invalid={!!errors.name}>
                  <FieldLabel htmlFor="competitor-name">Name</FieldLabel>
                  <Input
                    id="competitor-name"
                    placeholder="Acme Corp"
                    aria-invalid={!!errors.name}
                    {...register("name")}
                  />
                  <FieldError errors={[errors.name]} />
                </Field>
                <Field data-invalid={!!errors.domain}>
                  <FieldLabel htmlFor="competitor-domain">Domain</FieldLabel>
                  <Input
                    id="competitor-domain"
                    placeholder="acme.com"
                    aria-invalid={!!errors.domain}
                    {...register("domain")}
                  />
                  <FieldError errors={[errors.domain]} />
                </Field>
                <Field data-invalid={!!errors.pageUrl}>
                  <FieldLabel htmlFor="competitor-page-url">
                    Page to track (optional)
                  </FieldLabel>
                  <Input
                    id="competitor-page-url"
                    placeholder="https://acme.com/pricing"
                    aria-invalid={!!errors.pageUrl}
                    {...register("pageUrl")}
                  />
                  <FieldError errors={[errors.pageUrl]} />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Field className="min-w-32 flex-1">
                    <FieldLabel htmlFor="competitor-page-category">
                      Category
                    </FieldLabel>
                    <Controller
                      control={control}
                      name="pageCategory"
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger id="competitor-page-category" className="w-full">
                            <SelectValue>
                              {(value: CreateCompetitorWithPageInput["pageCategory"]) =>
                                PAGE_CATEGORY_LABELS[value]
                              }
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {PAGE_CATEGORIES.map((category) => (
                              <SelectItem key={category} value={category}>
                                {PAGE_CATEGORY_LABELS[category]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </Field>
                  <Field className="min-w-36 flex-1">
                    <FieldLabel htmlFor="competitor-scan-interval">
                      Scan frequency
                    </FieldLabel>
                    <Controller
                      control={control}
                      name="scanIntervalMinutes"
                      render={({ field }) => (
                        <Select
                          value={String(field.value)}
                          onValueChange={(value) => field.onChange(Number(value))}
                        >
                          <SelectTrigger id="competitor-scan-interval" className="w-full">
                            <SelectValue>
                              {(value: string) =>
                                SCAN_INTERVAL_OPTIONS.find(
                                  (option) => String(option.value) === value
                                )?.label
                              }
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {SCAN_INTERVAL_OPTIONS.map((option) => (
                              <SelectItem key={option.value} value={String(option.value)}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </Field>
                </div>
              </FieldGroup>
              <DialogFooter>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && <Spinner />}
                  Add competitor
                </Button>
              </DialogFooter>
            </form>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>
                {createdCompetitor.name} added
              </DialogTitle>
            </DialogHeader>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Separator className="flex-1" />
              discover more pages automatically
              <Separator className="flex-1" />
            </div>

            <DiscoverPagesPanel
              competitorId={createdCompetitor.id}
              workspaceId={workspaceId}
            />

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setOpen(false)
                  resetAll()
                }}
              >
                <Check />
                Done
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
