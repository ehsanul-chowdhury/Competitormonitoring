import { Controller, Get } from "@nestjs/common"

import { PrismaService } from "../prisma/prisma.service.js"

@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /** What the platform polls to decide whether this instance should take
   * traffic. A process that is listening but cannot reach its database is not
   * ready, so the check is a real query rather than a bare 200. */
  @Get()
  async check() {
    await this.prisma.$queryRaw`SELECT 1`
    return { status: "ok", uptime: Math.round(process.uptime()) }
  }
}
