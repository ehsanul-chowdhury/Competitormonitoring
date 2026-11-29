import { Body, Controller, Get, Param, Patch, Query, UseGuards } from "@nestjs/common"

import { JwtAuthGuard } from "../auth/jwt-auth.guard.js"
import { ZodValidationPipe } from "../common/zod-validation.pipe.js"
import { CurrentMembership } from "../workspaces/current-membership.decorator.js"
import type { Membership } from "../workspaces/membership.guard.js"
import { MembershipGuard } from "../workspaces/membership.guard.js"
import { NotificationsService } from "./notifications.service.js"
import type { NotificationsQuery } from "./notifications.service.js"
import { changeFeedbackSchema } from "./notifications.validation.js"
import type { ChangeFeedbackInput } from "./notifications.validation.js"

@UseGuards(JwtAuthGuard, MembershipGuard)
@Controller()
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get("notifications")
  list(@Query("workspaceId") workspaceId: string, @Query() query: NotificationsQuery) {
    return this.notifications.list(workspaceId, query)
  }

  /** Triage is a plain member action: anyone who can read the feed can say
   * whether a change was worth reading, so no AdminGuard here. */
  @Patch("notifications/:changeId/feedback")
  setFeedback(
    @Param("changeId") changeId: string,
    @Body("workspaceId") workspaceId: string,
    @CurrentMembership() membership: Membership,
    @Body(new ZodValidationPipe(changeFeedbackSchema)) body: ChangeFeedbackInput
  ) {
    return this.notifications.setFeedback(workspaceId, changeId, membership.userId, body)
  }

  @Get("search")
  search(@Query("workspaceId") workspaceId: string, @Query("q") q = "") {
    return this.notifications.search(workspaceId, q)
  }
}
