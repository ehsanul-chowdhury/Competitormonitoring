import Anthropic from "@anthropic-ai/sdk"

export const MODEL = "claude-opus-5"

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string }

export type AskOptions = {
  maxTokens?: number
  /** Thinking depth. Low suits the short, well-specified prompts here. */
  effort?: "low" | "medium" | "high" | "xhigh" | "max"
}

let client: Anthropic | null = null

function getClient() {
  if (!client) client = new Anthropic()
  return client
}

export function isAiConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY)
}

/**
 * Single-shot completion returning the reply text.
 *
 * Callers pass one flat message list including the system prompt, which this
 * splits apart: the Messages API takes the system prompt as its own parameter
 * and accepts only user and assistant turns in `messages`.
 */
export async function askClaude(
  messages: ChatMessage[],
  options: AskOptions = {}
): Promise<string> {
  if (!isAiConfigured()) {
    throw new Error("Anthropic is not configured")
  }

  const system = messages
    .filter((message) => message.role === "system")
    .map((message) => message.content)
    .join("\n\n")

  const turns = messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role as "user" | "assistant",
      content: message.content,
    }))

  if (turns.length === 0) {
    throw new Error("askClaude needs at least one user message")
  }

  const response = await getClient().beta.messages.create({
    model: MODEL,
    max_tokens: options.maxTokens ?? 2048,
    // Routes to a fallback model if a safety classifier declines the request,
    // so a false positive degrades to a different model rather than to the
    // caller's deterministic path.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort: options.effort ?? "low" },
    ...(system ? { system } : {}),
    messages: turns,
  })

  // A decline arrives as a normal 200, so it has to be checked rather than
  // caught. Callers already degrade on a throw.
  if (response.stop_reason === "refusal") {
    throw new Error("Claude declined the request")
  }

  const parts: string[] = []
  for (const block of response.content) {
    if (block.type === "text") parts.push(block.text)
  }

  const reply = parts.join("").trim()
  if (!reply) {
    throw new Error("Claude returned no text content")
  }
  return reply
}
