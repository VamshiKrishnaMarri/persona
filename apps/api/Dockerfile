# syntax=docker/dockerfile:1
#
# Production image for the Persona API.
# Monorepo-aware: `turbo prune` produces a minimal, cache-friendly subset so we
# only install and build what @persona/api actually needs. Used by Railway.

FROM node:20-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable && apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# ── Prune the workspace down to the API and its dependencies ──────────────────
FROM base AS pruner
RUN pnpm add -g turbo@^2.3.3
COPY . .
RUN turbo prune @persona/api --docker

# ── Install deps and build ────────────────────────────────────────────────────
FROM base AS installer
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
RUN pnpm turbo run build --filter=@persona/api

# ── Minimal runtime ─────────────────────────────────────────────────────────--
FROM base AS runner
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 persona
COPY --from=installer --chown=persona:nodejs /app .
USER persona
WORKDIR /app/apps/api
EXPOSE 3000
CMD ["node", "dist/main.js"]
