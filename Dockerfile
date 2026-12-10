# syntax=docker/dockerfile:1

# ---- base: Node with pnpm (version pinned by package.json "packageManager")
FROM docker.io/library/node:22-alpine AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app

# ---- deps: every dependency, dev ones included, on its own cached layer
FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store

# ---- build: compile TypeScript to dist/
FROM deps AS build
COPY . .
RUN pnpm build

# ---- test: the build stage plus the test runner (used by the `e2e` service:
#      unit tests first, then end-to-end tests against MySQL)
FROM build AS test
CMD ["sh", "-c", "pnpm test && pnpm test:e2e"]

# ---- prod-deps: runtime dependencies only
FROM base AS prod-deps
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --prod --store-dir /pnpm/store

# ---- runtime: compiled app + runtime dependencies, run as the `node` user
FROM docker.io/library/node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "dist/main"]
