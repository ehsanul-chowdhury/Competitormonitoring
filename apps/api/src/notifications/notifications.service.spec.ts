import { NotFoundException } from "@nestjs/common"
import { describe, expect, it, vi } from "vitest"

import { NotificationsService } from "./notifications.service.js"
import { parseFeedStatus } from "./notifications.validation.js"
import type { PrismaService } from "../prisma/prisma.service.js"

type UpdateManyArgs = {
  where: { id: string }
  data: {
    feedback: string | null
    feedbackBy: string | null
    feedbackAt: Date | null
  }
}

/** The service reaches the database only through `scopedDb`, which is a thin
 * `$extends` wrapper, so a stub standing in for the extended client is enough
 * to assert what the triage write actually sends. */
function serviceWithUpdateResult(count: number) {
  const updateMany = vi.fn(async (_args: UpdateManyArgs) => ({ count }))
  const prisma = {
    $extends: () => ({ changeEvent: { updateMany } }),
  } as unknown as PrismaService

  return { service: new NotificationsService(prisma), updateMany }
}

describe("parseFeedStatus", () => {
  it("defaults to the review queue", () => {
    expect(parseFeedStatus(undefined)).toBe("review")
    expect(parseFeedStatus("")).toBe("review")
  })

  it("accepts the real buckets and ignores anything else", () => {
    expect(parseFeedStatus("useful")).toBe("useful")
    expect(parseFeedStatus("dismissed")).toBe("dismissed")
    expect(parseFeedStatus("all")).toBe("all")
    expect(parseFeedStatus("'; drop table change_events--")).toBe("review")
  })
})

describe("NotificationsService.setFeedback", () => {
  it("records who triaged the change and when", async () => {
    const { service, updateMany } = serviceWithUpdateResult(1)

    const before = Date.now()
    const result = await service.setFeedback("ws-1", "change-1", "user-1", {
      feedback: "useful",
    })

    expect(result).toEqual({ id: "change-1", feedback: "useful" })

    const args = updateMany.mock.calls[0]![0]
    expect(args.where).toEqual({ id: "change-1" })
    expect(args.data.feedback).toBe("useful")
    expect(args.data.feedbackBy).toBe("user-1")
    expect(args.data.feedbackAt!.getTime()).toBeGreaterThanOrEqual(before)
  })

  it("clears all three columns when the triage is undone", async () => {
    const { service, updateMany } = serviceWithUpdateResult(1)

    await service.setFeedback("ws-1", "change-1", "user-1", { feedback: null })

    expect(updateMany.mock.calls[0]![0]).toEqual({
      where: { id: "change-1" },
      data: { feedback: null, feedbackBy: null, feedbackAt: null },
    })
  })

  it("reads a change from another workspace as not found", async () => {
    // Nothing matched, because the scoped client added this workspace's id to
    // the where clause. Silently reporting success would tell the caller a
    // change they cannot see had been triaged.
    const { service } = serviceWithUpdateResult(0)

    await expect(
      service.setFeedback("ws-1", "someone-elses-change", "user-1", { feedback: "dismissed" })
    ).rejects.toThrow(NotFoundException)
  })
})
