import { z } from "zod"

/** Triage state for one change. `null` clears it, which is how the undo on an
 * already-triaged change is expressed — the same endpoint either way. */
export const changeFeedbackSchema = z.object({
  feedback: z.enum(["useful", "dismissed"]).nullable(),
})
export type ChangeFeedbackInput = z.infer<typeof changeFeedbackSchema>

/** Which triage bucket the feed is showing. "review" is the default because
 * an untriaged change is the only kind that still needs someone to look. */
export const FEED_STATUSES = ["review", "useful", "dismissed", "all"] as const
export type FeedStatus = (typeof FEED_STATUSES)[number]

export function parseFeedStatus(value: string | undefined): FeedStatus {
  return FEED_STATUSES.find((status) => status === value) ?? "review"
}
