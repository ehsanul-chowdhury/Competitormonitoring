"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, ArrowRight, Check, Clock, PlugsConnected } from "@phosphor-icons/react/ssr"

import { cn } from "@/lib/utils"
import { domainFromInput, looksLikeDomain } from "@/lib/validations/competitor"
import {
  AUTH_ACTION_CLASSNAME,
  AUTH_HEADING_CLASSNAME,
  AUTH_INPUT_CLASSNAME,
  AUTH_SECONDARY_ACTION_CLASSNAME,
  AUTH_SUBLINE_CLASSNAME,
  AUTH_SUBMIT_CLASSNAME,
  AUTH_TEXTAREA_CLASSNAME,
} from "@/components/auth/auth-styles"
import { OnboardingProgress } from "@/components/onboarding/onboarding-progress"
import { DiscoverPagesPanel } from "@/components/competitors/discover-pages-dialog"
import { SiteIcon } from "@/components/competitors/site-icon"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"

const STEP_COUNT = 4

/** The card a suggested competitor sits in. Same hairline-and-shadow
 * treatment as the auth fields, so the picker reads as part of the same
 * screen as the form it follows. */
const SUGGESTION_CARD_CLASSNAME =
  "flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"

type StepId = "business" | "competitor" | "pages" | "alerts"

type CompetitorSuggestion = {
  name: string
  domain: string
  description: string
}

const STEP_INDEX: Record<StepId, number> = {
  business: 1,
  competitor: 2,
  pages: 3,
  alerts: 4,
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[11px] leading-4 font-semibold tracking-[0.12em] text-muted-foreground uppercase">
      {children}
    </span>
  )
}

export function OnboardingWizard({ isAdditional }: { isAdditional: boolean }) {
  const router = useRouter()
  const [step, setStep] = useState<StepId>("business")
  const [error, setError] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  const [businessName, setBusinessName] = useState("")
  const [businessSite, setBusinessSite] = useState("")
  const [businessDoes, setBusinessDoes] = useState("")
  const [workspaceId, setWorkspaceId] = useState<string | null>(null)

  const [suggestions, setSuggestions] = useState<CompetitorSuggestion[]>([])
  const [isTypingCompetitor, setIsTypingCompetitor] = useState(false)
  const [choosingDomain, setChoosingDomain] = useState<string | null>(null)

  const [competitorName, setCompetitorName] = useState("")
  const [competitorDomain, setCompetitorDomain] = useState("")
  const [competitorId, setCompetitorId] = useState<string | null>(null)
  const [pagesAdded, setPagesAdded] = useState(0)

  // Guards against a double-submit creating two workspaces before React has
  // re-rendered the disabled button.
  const submittingRef = useRef(false)

  /** Returns the workspace id, or null when the save failed and the error is
   * already on screen. */
  async function saveWorkspace(): Promise<string | null> {
    // The site and the description are folded into one profile string
    // because that is the shape change analysis reads: free prose about what
    // this team sells, not separate columns.
    const profileParts = [
      `Website: ${businessSite.trim()}`,
      businessDoes.trim() ? businessDoes.trim() : null,
    ].filter(Boolean)

    const body = JSON.stringify({
      name: businessName.trim(),
      productProfile: profileParts.join("\n"),
    })

    // Coming back from step two edits the workspace created on the first pass.
    // Posting again would leave an orphan workspace behind every time someone
    // corrects a typo.
    const res = workspaceId
      ? await fetch(`/api/workspaces/${workspaceId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body,
        })
      : await fetch("/api/workspaces", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        })

    const data = await res.json().catch(() => ({}))

    if (!res.ok) {
      setError(data.error ?? "Couldn't create that workspace.")
      return null
    }
    return workspaceId ?? data.id
  }

  /** Suggestions are a head start, not a gate: anything that goes wrong here
   * drops the user on the manual form instead of stopping onboarding. */
  async function findCompetitors(id: string): Promise<CompetitorSuggestion[]> {
    try {
      const res = await fetch("/api/ai/competitor-suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: id,
          site: businessSite.trim(),
          businessName: businessName.trim(),
          description: businessDoes.trim() || undefined,
        }),
      })
      if (!res.ok) return []
      const data = await res.json()
      return data.suggestions ?? []
    } catch {
      return []
    }
  }

  async function submitBusiness(event: React.FormEvent) {
    event.preventDefault()
    if (submittingRef.current) return
    submittingRef.current = true
    setIsBusy(true)
    setError(null)

    try {
      const id = await saveWorkspace()
      if (!id) return

      setWorkspaceId(id)
      const found = await findCompetitors(id)
      setSuggestions(found)
      setIsTypingCompetitor(found.length === 0)
      setStep("competitor")
      // Deliberately no router.refresh() here: this page redirects to the
      // dashboard once a workspace exists, so refreshing mid-wizard would
      // re-run that check and eject the user before they add a competitor.
    } finally {
      submittingRef.current = false
      setIsBusy(false)
    }
  }

  async function addCompetitor(name: string, domainInput: string) {
    if (!workspaceId || submittingRef.current) return
    submittingRef.current = true
    setIsBusy(true)
    setError(null)

    const domain = domainFromInput(domainInput)

    try {
      const res = await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          // The name is optional in the UI; the domain is a sane stand-in
          // and the user can rename it from the competitor page.
          name: name.trim() || domain,
          domain,
        }),
      })
      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        setError(data.error ?? "Couldn't add that competitor.")
        return
      }

      setCompetitorDomain(domain)
      setCompetitorId(data.id)
      setStep("pages")
    } finally {
      submittingRef.current = false
      setIsBusy(false)
      setChoosingDomain(null)
    }
  }

  function chooseSuggestion(suggestion: CompetitorSuggestion) {
    setChoosingDomain(suggestion.domain)
    setCompetitorName(suggestion.name)
    addCompetitor(suggestion.name, suggestion.domain)
  }

  function finish() {
    router.push("/dashboard")
    router.refresh()
  }

  return (
    <div className="flex w-full flex-col gap-7">
      <div className="flex flex-col gap-5">
        <OnboardingProgress current={STEP_INDEX[step]} total={STEP_COUNT} />
        <span className="h-px w-full bg-border" />
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {step === "business" && (
        <form onSubmit={submitBusiness} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <h1 className={AUTH_HEADING_CLASSNAME}>
              {isAdditional ? "Create a new workspace" : "Tell us about your business"}
            </h1>
            <p className={AUTH_SUBLINE_CLASSNAME}>
              This is what we compare competitor moves against, so your briefings
              say what a change means for you.
            </p>
          </div>

          <Field>
            <FieldLabel htmlFor="business-name" className="text-[13px] font-medium tracking-[-0.025em]">
              Business name <span className="text-muted-foreground">Required</span>
            </FieldLabel>
            <Input
              id="business-name"
              value={businessName}
              onChange={(event) => setBusinessName(event.target.value)}
              placeholder="Acme Inc."
              autoComplete="organization"
              className={AUTH_INPUT_CLASSNAME}
              autoFocus
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="business-site" className="text-[13px] font-medium tracking-[-0.025em]">
              Business website <span className="text-muted-foreground">Required</span>
            </FieldLabel>
            <Input
              id="business-site"
              value={businessSite}
              onChange={(event) => setBusinessSite(event.target.value)}
              placeholder="https://acme.com"
              className={AUTH_INPUT_CLASSNAME}
            />
            <FieldDescription>
              We read it to work out who you compete with.
            </FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor="business-does" className="text-[13px] font-medium tracking-[-0.025em]">
              What does your business do?
            </FieldLabel>
            <Textarea
              id="business-does"
              value={businessDoes}
              onChange={(event) => setBusinessDoes(event.target.value)}
              placeholder="We help product teams understand customer feedback."
              rows={3}
              className={cn(AUTH_TEXTAREA_CLASSNAME, "resize-none")}
            />
            <FieldDescription>
              Optional, but the more we know the sharper the briefings get.
            </FieldDescription>
          </Field>

          <div className="flex justify-end">
            <Button
              type="submit"
              size="lg"
              disabled={
                businessName.trim().length < 2 || !looksLikeDomain(businessSite) || isBusy
              }
              className={AUTH_ACTION_CLASSNAME}
            >
              {isBusy ? (
                <>
                  <Spinner />
                  Finding competitors…
                </>
              ) : (
                <>
                  Continue
                  <ArrowRight />
                </>
              )}
            </Button>
          </div>
        </form>
      )}

      {step === "competitor" && !isTypingCompetitor && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <Eyebrow>A head start</Eyebrow>
            <h1 className={AUTH_HEADING_CLASSNAME}>
              We found a few competitors to watch.
            </h1>
            <p className={AUTH_SUBLINE_CLASSNAME}>
              Pick one to start monitoring, or enter a different company
              yourself. You can add the rest later.
            </p>
          </div>

          <div className="grid gap-3">
            {suggestions.map((suggestion) => (
              <div
                key={suggestion.domain}
                className={SUGGESTION_CARD_CLASSNAME}
              >
                <div className="flex items-center gap-3">
                  <SiteIcon domain={suggestion.domain} name={suggestion.name} />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-semibold tracking-[-0.014em]">
                      {suggestion.name}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {suggestion.domain}
                    </span>
                  </div>
                </div>

                {suggestion.description && (
                  <p className="line-clamp-2 text-xs leading-4 text-muted-foreground">
                    {suggestion.description}
                  </p>
                )}

                <Button
                  type="button"
                  size="lg"
                  className={cn(AUTH_SUBMIT_CLASSNAME, "mt-auto")}
                  disabled={isBusy}
                  onClick={() => chooseSuggestion(suggestion)}
                >
                  {choosingDomain === suggestion.domain && <Spinner />}
                  Choose
                </Button>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-border pt-5">
            <Button
              type="button"
              variant="ghost"
              className={AUTH_SECONDARY_ACTION_CLASSNAME}
              disabled={isBusy}
              onClick={() => setStep("business")}
            >
              <ArrowLeft />
              Back
            </Button>
            <Button
              type="button"
              variant="ghost"
              className={AUTH_SECONDARY_ACTION_CLASSNAME}
              disabled={isBusy}
              onClick={() => setIsTypingCompetitor(true)}
            >
              Enter a competitor manually
            </Button>
          </div>
        </div>
      )}

      {step === "competitor" && isTypingCompetitor && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            addCompetitor(competitorName, competitorDomain)
          }}
          className="flex flex-col gap-5"
        >
          <div className="flex flex-col gap-1.5">
            <h1 className={AUTH_HEADING_CLASSNAME}>
              Add your first competitor
            </h1>
            <p className={AUTH_SUBLINE_CLASSNAME}>
              Give us a public website and we&apos;ll work out which pages signal
              a real move.
            </p>
          </div>

          <Field>
            <FieldLabel htmlFor="competitor-domain" className="text-[13px] font-medium tracking-[-0.025em]">
              Competitor website <span className="text-muted-foreground">Required</span>
            </FieldLabel>
            <Input
              id="competitor-domain"
              value={competitorDomain}
              onChange={(event) => setCompetitorDomain(event.target.value)}
              placeholder="https://competitor.com"
              className={AUTH_INPUT_CLASSNAME}
              autoFocus
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="competitor-name" className="text-[13px] font-medium tracking-[-0.025em]">
              Competitor name <span className="text-muted-foreground">Optional</span>
            </FieldLabel>
            <Input
              id="competitor-name"
              value={competitorName}
              onChange={(event) => setCompetitorName(event.target.value)}
              placeholder="We'll use the domain if you leave this blank"
              className={AUTH_INPUT_CLASSNAME}
            />
          </Field>

          <div className="flex items-start gap-2 rounded-md border border-border bg-muted/40 px-3 py-2.5 text-xs leading-4 text-muted-foreground">
            <Clock className="mt-px size-3.5 shrink-0" />
            <span>
              The first scan builds a baseline. You&apos;ll start seeing changes
              from the scan after that.
            </span>
          </div>

          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              className={AUTH_SECONDARY_ACTION_CLASSNAME}
              disabled={isBusy}
              onClick={() =>
                suggestions.length > 0
                  ? setIsTypingCompetitor(false)
                  : setStep("business")
              }
            >
              <ArrowLeft />
              {suggestions.length > 0 ? "Back to suggestions" : "Back"}
            </Button>
            <Button
              type="submit"
              size="lg"
              disabled={!looksLikeDomain(competitorDomain) || isBusy}
              className={AUTH_ACTION_CLASSNAME}
            >
              {isBusy && <Spinner />}
              Start monitoring
              <ArrowRight />
            </Button>
          </div>
        </form>
      )}

      {step === "pages" && workspaceId && competitorId && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <Eyebrow>Monitoring setup</Eyebrow>
            <h1 className={AUTH_HEADING_CLASSNAME}>
              Your first competitor is ready.
            </h1>
            <p className={AUTH_SUBLINE_CLASSNAME}>
              We crawled {competitorDomain} and ranked the pages that usually
              carry a real move. Add what looks right; you can change this
              anytime.
            </p>
          </div>

          <DiscoverPagesPanel
            competitorId={competitorId}
            workspaceId={workspaceId}
            onAdded={(count) => setPagesAdded((total) => total + count)}
          />

          <div className="flex items-center justify-between gap-3 border-t border-border pt-5">
            <span className="text-xs text-muted-foreground">
              {pagesAdded > 0
                ? `${pagesAdded} page${pagesAdded === 1 ? "" : "s"} queued for the first scan.`
                : "You can skip this and add pages later."}
            </span>
            <Button
              type="button"
              size="lg"
              className={AUTH_ACTION_CLASSNAME}
              onClick={() => setStep("alerts")}
            >
              Continue
              <ArrowRight />
            </Button>
          </div>
        </div>
      )}

      {step === "alerts" && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <Eyebrow>Optional next step</Eyebrow>
            <h1 className={AUTH_HEADING_CLASSNAME}>
              Keep important changes where your team works
            </h1>
            <p className={AUTH_SUBLINE_CLASSNAME}>
              Route the changes we rate high or critical into email or a channel,
              so nobody has to remember to check the dashboard.
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-subtle text-brand">
              <PlugsConnected className="size-4.5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-semibold tracking-[-0.014em]">
                Notification routing
              </span>
              <span className="text-xs leading-4 text-muted-foreground">
                Choose which priorities reach you, and where.
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 rounded-xl"
              nativeButton={false}
              render={<Link href="/integrations" />}
            >
              Set up
            </Button>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-border pt-5">
            <Button
              type="button"
              variant="ghost"
              className={AUTH_SECONDARY_ACTION_CLASSNAME}
              onClick={finish}
            >
              I&apos;ll do this later
            </Button>
            <Button type="button" size="lg" className={AUTH_ACTION_CLASSNAME} onClick={finish}>
              Go to dashboard
              <ArrowRight />
            </Button>
          </div>
        </div>
      )}

      {step === "alerts" && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Check className="size-3.5 text-brand" />
          Workspace created and your first competitor is queued for scanning.
        </p>
      )}
    </div>
  )
}
