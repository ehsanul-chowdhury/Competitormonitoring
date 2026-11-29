import { NestFactory } from "@nestjs/core"
import helmet from "helmet"

import { AppModule } from "./app.module.js"

/** Without these the process still starts and then fails on the first request
 * that needs them, which in a deployment reads as a healthy instance serving
 * errors. Failing at boot keeps a bad config from taking traffic at all. */
const REQUIRED_ENV = ["DATABASE_URL", "INTERNAL_API_SECRET", "REDIS_URL"] as const

function assertEnv() {
  const missing = REQUIRED_ENV.filter((key) => !process.env[key]?.trim())
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`)
  }
}

async function bootstrap() {
  assertEnv()

  const app = await NestFactory.create(AppModule)
  app.use(helmet())
  app.enableShutdownHooks()

  const port = Number(process.env.PORT ?? 4100)
  // Containers route traffic in from outside the namespace, so binding to
  // loopback would leave the service unreachable however healthy it is.
  await app.listen(port, "0.0.0.0")
  console.log(`IntelFlock API listening on port ${port}`)
}

await bootstrap()
