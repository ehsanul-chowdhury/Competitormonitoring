import {
  defineRailway,
  github,
  postgres,
  preserve,
  project,
  redis,
  service,
  volume,
} from "railway/iac"

const REPO = "ehsanul-chowdhury/Competitormonitoring"

export default defineRailway(() => {
  const db = postgres("postgres")
  const cache = redis("redis")

  // Page snapshots are the one thing a container cannot afford to lose: a scan
  // diffs the new page against the last snapshot, so an empty store makes every
  // page look unchanged and the feed goes quiet after each release.
  // 500MB is the cap on the current Railway plan. Snapshots are extracted
  // text at a few KB each, so this holds tens of thousands of them; raise it
  // alongside the plan if scan history ever outgrows it.
  const storage = volume("storage", { sizeMB: 500, region: "iad" })

  const api = service("api", {
    source: github(REPO),
    build: { builder: "DOCKERFILE", dockerfilePath: "apps/api/Dockerfile" },
    healthcheck: "/health",
    healthcheckTimeout: 120,
    // Runs inside the project on the private network, so the database never
    // needs a public proxy to be migrated. A failure here stops the release.
    preDeploy: "cd /app && npx prisma migrate deploy",
    volumeMounts: { storage: { mountPath: "/app/storage" } },
    env: {
      DATABASE_URL: db.env.DATABASE_URL,
      REDIS_URL: cache.env.REDIS_URL,
      PORT: "4100",
      STORAGE_DIR: "/app/storage/snapshots",
      // Set once with `railway variables`; preserve() keeps the stored value
      // rather than writing a secret into the repository.
      INTERNAL_API_SECRET: preserve(),
      ANTHROPIC_API_KEY: preserve(),
    },
  })

  const web = service("web", {
    source: github(REPO),
    build: { builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    healthcheck: "/login",
    healthcheckTimeout: 120,
    volumeMounts: { storage: { mountPath: "/app/storage" } },
    env: {
      DATABASE_URL: db.env.DATABASE_URL,
      // Private networking, so API traffic never leaves the project.
      NEST_API_URL: `http://${api.env.RAILWAY_PRIVATE_DOMAIN}:4100`,
      AVATAR_DIR: "/app/storage/avatars",
      COMPETITOR_SHOT_DIR: "/app/storage/competitor-shots",
      // Must match the API's value exactly: it signs the short-lived token
      // the web app mints to prove who is calling.
      INTERNAL_API_SECRET: preserve(),
      RESEND_API_KEY: preserve(),
      NEXT_PUBLIC_APP_URL: preserve(),
    },
  })

  return project("intelflock", { resources: [db, cache, storage, api, web] })
})
