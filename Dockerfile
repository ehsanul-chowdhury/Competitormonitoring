# Next.js web app. The Nest API ships from apps/api/Dockerfile.
FROM node:22-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable
WORKDIR /app

# Dependencies resolve from the lockfile alone, so this layer is reused on any
# change that does not touch the manifests.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
RUN pnpm install --frozen-lockfile

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY . .
# The client is generated from the schema, so it has to exist before the build
# typechecks anything that imports it. Generation never connects, but the
# Prisma config resolves the datasource URL eagerly, so a placeholder stands
# in until the real value is injected at runtime.
# NEXT_PUBLIC_* values are inlined into the client bundle as the build runs,
# not read at boot, so they have to exist here. Platform variables are only
# present at runtime unless the build declares them, which is why the browser
# ended up with an empty Firebase config the first time round.
ARG NEXT_PUBLIC_FIREBASE_API_KEY
ARG NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
ARG NEXT_PUBLIC_FIREBASE_PROJECT_ID
ARG NEXT_PUBLIC_FIREBASE_APP_ID
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
ARG NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_FIREBASE_API_KEY=$NEXT_PUBLIC_FIREBASE_API_KEY \
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=$NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN \
    NEXT_PUBLIC_FIREBASE_PROJECT_ID=$NEXT_PUBLIC_FIREBASE_PROJECT_ID \
    NEXT_PUBLIC_FIREBASE_APP_ID=$NEXT_PUBLIC_FIREBASE_APP_ID \
    NEXT_PUBLIC_GOOGLE_CLIENT_ID=$NEXT_PUBLIC_GOOGLE_CLIENT_ID \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL

RUN DATABASE_URL="postgresql://placeholder" pnpm prisma generate
RUN pnpm build

FROM base AS runner
ENV NODE_ENV=production
# The app itself still runs as this unprivileged user -- see
# docker-entrypoint.sh for why the container no longer starts as it directly.
RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 --gid nodejs nextjs
# Lets the entrypoint drop from root to nextjs after fixing up permissions.
RUN apt-get update && apt-get install -y --no-install-recommends gosu && rm -rf /var/lib/apt/lists/*

COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/public ./public
# Seeding runs against the deployed database, so the script and its client
# come along rather than being rebuilt on the host.
COPY --from=build --chown=nextjs:nodejs /app/scripts ./scripts
COPY --from=build --chown=nextjs:nodejs /app/prisma ./prisma
# The standalone output only traces what the server imports at runtime, which
# never includes the `prisma` CLI binary itself. Copying the whole pnpm tree
# (rather than cherry-picking the prisma package) keeps its own dependencies'
# symlinks intact, so the container can apply pending migrations on boot
# instead of the schema silently drifting from what the code expects.
COPY --from=build --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 3000
ENV PORT=3000 HOSTNAME=0.0.0.0
# Stays root so the entrypoint can chown the volume Railway mounts over
# /app/storage at boot -- it execs into nextjs itself before the app starts.
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && node server.js"]
