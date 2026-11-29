import {
  BadGatewayException,
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common"

import { JwtAuthGuard } from "../auth/jwt-auth.guard.js"
import { ZodValidationPipe } from "../common/zod-validation.pipe.js"
import { MembershipGuard } from "../workspaces/membership.guard.js"
import { AiService } from "./ai.service.js"
import { chatBodySchema, competitorSuggestionsBodySchema } from "./ai.validation.js"
import type { ChatMessage } from "./lib/anthropic.js"

@UseGuards(JwtAuthGuard, MembershipGuard)
@Controller("ai")
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get("suggestions")
  async suggestions(@Query("workspaceId") workspaceId: string) {
    return { suggestions: await this.ai.suggestions(workspaceId) }
  }

  @Post("competitor-suggestions")
  competitorSuggestions(
    @Body("workspaceId") workspaceId: string,
    @Body(new ZodValidationPipe(competitorSuggestionsBodySchema))
    body: ReturnType<typeof competitorSuggestionsBodySchema.parse>
  ) {
    return this.ai.competitorSuggestions(workspaceId, body)
  }

  @Post("chat")
  async chat(
    @Body("workspaceId") workspaceId: string,
    @Body(new ZodValidationPipe(chatBodySchema)) body: { messages: ChatMessage[] }
  ) {
    try {
      return await this.ai.chat(workspaceId, body.messages)
    } catch {
      throw new BadGatewayException("The AI assistant couldn't respond. Try again in a moment.")
    }
  }
}
