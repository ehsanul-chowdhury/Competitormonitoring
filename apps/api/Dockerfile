# Nest API. Built from the repository root so the workspace lockfile and the
# Prisma schema are both in context:
#   docker build -f apps/api/Dockerfile .
FROM node:22-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
RUN pnpm install --frozen-lockfile

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY . .
# This package generates its own client to its own output path; see the note
# in apps/api/prisma/schema.prisma for why it cannot share the app.s.
# Generation reads the schema and never opens a connection, but the Prisma
# config resolves the datasource URL eagerly, so a placeholder satisfies it.
# The real value is injected at runtime.
RUN DATABASE_URL="postgresql://placeholder" \
    pnpm --filter api exec prisma generate --schema prisma/schema.prisma
RUN pnpm --filter api build

FROM base AS runner
ENV NODE_ENV=production
RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 --gid nodejs nestjs

COPY --from=build --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=build --chown=nestjs:nodejs /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build --chown=nestjs:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=nestjs:nodejs /app/apps/api/generated ./apps/api/generated
COPY --from=build --chown=nestjs:nodejs /app/apps/api/package.json ./apps/api/
# Migrations are owned by the root schema (this package never runs them, see
# the note in apps/api/prisma/schema.prisma). They ship here because this is
# the image that already carries the full node_modules, CLI included.
COPY --from=build --chown=nestjs:nodejs /app/prisma ./prisma
COPY --from=build --chown=nestjs:nodejs /app/prisma.config.ts ./prisma.config.ts

USER nestjs
WORKDIR /app/apps/api
EXPOSE 4100
ENV PORT=4100

# Migrations run here rather than as a separate platform step so their output
# lands in the deploy log and the server cannot start against a schema that
# failed to apply. `migrate deploy` is idempotent and takes an advisory lock,
# so a restart or a second replica is safe.
CMD ["sh", "-c", "cd /app && npx prisma migrate deploy && cd /app/apps/api && exec node dist/main"]
