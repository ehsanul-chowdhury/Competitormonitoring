import { defineConfig, env } from "prisma/config"

// Local convenience only. A deployment injects these directly, and there
// is no env file in the image, so a missing one is not an error.
try {
  process.loadEnvFile(".env.local")
} catch {
  // Nothing to load; rely on the environment as given.
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: env("DATABASE_URL"),
  },
})
