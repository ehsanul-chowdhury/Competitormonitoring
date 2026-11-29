import { z } from "zod"

export const chatBodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(4000),
      })
    )
    .min(1)
    .max(20),
})

export const competitorSuggestionsBodySchema = z.object({
  site: z.string().trim().min(3, "Enter your business website").max(253),
  businessName: z.string().trim().max(80).optional(),
  description: z.string().trim().max(2000).optional(),
})
export type CompetitorSuggestionsInput = z.infer<typeof competitorSuggestionsBodySchema>
