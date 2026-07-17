# Implementation Log

A living, review-oriented record of **what has actually been built**, file by file,
so each change can be tracked and reviewed. It complements — does not replace —
the design docs (`0001`–`0013`) and the sprint plan
([`0011-roadmap.md`](0011-roadmap.md), which is authoritative for _when_ things ship).

- **What this is:** ground truth of the code as it exists today.
- **How to use it:** review each row, tick the box, note issues. `Status` reflects
  reality, not intent.
- **Legend:** ✅ done & verified · 🟡 stub/seam (intentionally empty) · ⬜ not started.

---

## Current state

| Gate                                | Result                                                                                                 | Command                      |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------- |
| Typecheck                           | ✅ pass (9/9)                                                                                          | `pnpm typecheck`             |
| Lint (strict, no `any`)             | ✅ pass (9/9)                                                                                          | `pnpm lint`                  |
| Build (all workspaces)              | ✅ pass                                                                                                | `pnpm build`                 |
| Tests                               | ✅ pass (93 specs / 18 suites — incl. Supertest e2e)                                                   | `pnpm test`                  |
| Boot + `/api/health` + `/api/ready` | ✅ verified against Neon: health 200; ready 200 `degraded` (Postgres critical-up, Redis optional-down) | `node apps/api/dist/main.js` |

**Infrastructure Milestone: CLOSED** — tagged `v0.2.0-infrastructure`.
Verified against real infrastructure: Neon migrations applied + schema integrity;
full auth journey **15/15** against real Postgres; **comprehensive Cloudflare R2
verification (2026-07-16, 20/20 checks)** — presigned PUT (short-lived, ≤5 min),
upload, object confirmed via HEAD, metadata persistence, byte-for-byte download,
expired + tampered URLs rejected (403), and **oversized / content-type-mismatched
uploads rejected server-side at `complete`** (bad object deleted). Retention
(RFC 0001) and Wardrobe (RFC 0002) policies accepted; P0-1, P0-2, and P1-4 closed.
One finding remains: R2 CORS unset (web-launch only) — see
[TECH_DEBT.md](TECH_DEBT.md).

**Slice 3 (Wardrobe): COMPLETE** — the approved RFC 0002 shape, built to Clean
Architecture (domain entity → repository port → Prisma adapter + in-memory fake
→ service → thin controller). CRUD + filter/paginate, archive/favourite, soft
delete, and **WardrobeImage ↔ WardrobeItem linking** (the FK lives on the
Media-owned image; Wardrobe drives the link one-directionally, ADR 0008).
OpenAPI documented; unit + integration specs added. **Verified 11/11 against real
Neon** (enums + JSON persisted, FK set/nulled, soft-delete). No Vision — manual
attribute entry only.

**Slice 4 (Vision Intelligence): IMPLEMENTED (behind a feature flag)** — ADR 0011
built to Clean Architecture. The five-stage pipeline runs off the request path
(async `JobQueue` port + in-process adapter), orchestrated by **Persona Core**
(its first real responsibility, ADR 0004): image-quality gate → **detection**
(reusable Detection Report) → **extraction** (separate contract) →
**Persona normalization & validation** (anti-corruption to RFC 0002) → persist
`aiMetadata` suggestions + structured `detectionMeta`. **AI provenance**
(provider, model, detection/prompt/normalization versions, timestamp) is stored
with every analysis; **raw provider output is never persisted**; canonical
columns change **only through human verification** (`POST /wardrobe/items/:id/verify`).
The `IAiGateway.analyzeImage` boundary keeps providers replaceable — a **`stub`
adapter** serves it while a **benchmark harness + golden dataset** compare
candidates (provider selection stays open). Enabled by `VISION_ENABLED` (off by
default). Verified **11/11 against real Neon** (async suggestions → provenance →
structured detectionMeta → human verify writes canonical).

**Now: Product Validation** (no new product features, no Slice 5). Deliverables in
[`docs/validation/`](validation/): usability study + success metrics, wardrobe
analytics event catalog, Vision evaluation dashboard, and the
[Beta Readiness Checklist](validation/0004-beta-readiness-checklist.md).
Recommendation: launch the 10-user beta **manual-first** (Vision off) until the
provider benchmark completes. ADR 0010 (AI direction) remains Proposed.
**Git:** clean; known debt tracked in [TECH_DEBT.md](TECH_DEBT.md).

---

## Sprint 2 — Slice 1: Auth + Users

Roadmap-aligned first vertical slice (see decisions in
[ADR 0004–0007](adr/)). Everything is behind an interface (repository ports over
Prisma, `CachePort` over Redis, `StoragePort` over R2, `IPasswordHasher`), Prisma
connects lazily, and services are unit-testable with in-memory fakes.

### Data model (Slice-1 subset of the 14-entity design)

| File                                                               | What                                                                                              | Status                    |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ------------------------- |
| [`schema.prisma`](../apps/api/prisma/schema.prisma)                | `User` (expanded), `Profile`, `BodyProfile`, `Session`, `Consent` + 3 enums, convention-compliant | ✅                        |
| [`migrations/…_slice1_auth_users`](../apps/api/prisma/migrations/) | Generated migration SQL (apply once a DB is reachable)                                            | 🟡 generated, not applied |

### Shared infrastructure (behind interfaces)

| Concern   | Port          | Adapter / notes                                                                 | Status |
| --------- | ------------- | ------------------------------------------------------------------------------- | ------ |
| Logging   | —             | `nestjs-pino`, correlation IDs (`x-request-id`), redaction                      | ✅     |
| Errors    | —             | Global `AllExceptionsFilter` → `{error:{code,message,details,requestId}}`       | ✅     |
| Cache     | `CachePort`   | `RedisCacheAdapter` (ioredis, lazy, fail-open)                                  | ✅     |
| Storage   | `StoragePort` | `R2StorageAdapter` (S3 presigned URLs)                                          | ✅     |
| Config    | —             | Env schema extended (JWT, R2, LOG_LEVEL); fail-fast                             | ✅     |
| Hardening | —             | `helmet`, `@nestjs/throttler` (100/60s), URI versioning, Swagger at `/api/docs` | ✅     |

### Auth module

| File                                                                    | Responsibility                                                                                                        | Status |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------ |
| [`token/`](../apps/api/src/modules/auth/token/)                         | `TokenService` (JWT access + opaque refresh + SHA-256 hash), `JwtAuthGuard`, `@CurrentUser`, global `AuthTokenModule` | ✅     |
| [`domain/`](../apps/api/src/modules/auth/domain/)                       | `SessionRepository` + `PasswordHasher` ports                                                                          | ✅     |
| [`infra/`](../apps/api/src/modules/auth/infra/)                         | Prisma session adapter, Argon2id hasher, in-memory fakes                                                              | ✅     |
| [`auth.service.ts`](../apps/api/src/modules/auth/auth.service.ts)       | register / login / refresh (rotating) / logout (revoke)                                                               | ✅     |
| [`auth.controller.ts`](../apps/api/src/modules/auth/auth.controller.ts) | `POST /api/v1/auth/{register,login,refresh,logout}`, `GET /auth/me`                                                   | ✅     |

### Users module

| File                                                                       | Responsibility                                                              | Status |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------ |
| [`domain/`](../apps/api/src/modules/users/domain/)                         | `UserRepository`, `ProfileRepository`, `ConsentRepository` ports + entities | ✅     |
| [`infra/`](../apps/api/src/modules/users/infra/)                           | Prisma adapters (soft-delete filter, error mapping) + in-memory fakes       | ✅     |
| [`users.service.ts`](../apps/api/src/modules/users/users.service.ts)       | account ops for Auth, profile, onboarding, consent ledger                   | ✅     |
| [`users.controller.ts`](../apps/api/src/modules/users/users.controller.ts) | `GET/PATCH /users/me…`, onboarding, consents (guarded)                      | ✅     |

### Verified at runtime (no DB required)

`/api/health` 200 · invalid register → 400 `VALIDATION_FAILED` (per-field details) ·
`users/me` without token → 401 `UNAUTHENTICATED` · Swagger lists all 10 endpoints ·
11/11 unit tests pass.

### Blocked / deferred

- **Apply migration + DB round-trip e2e** — no Docker/Postgres in this
  environment; migration is generated and ready (`prisma migrate deploy`).
- **Wardrobe, Media, Vision, recommendations** — later slices; not started.

---

## Sprint 2 — Slice 2: Media + readiness

Signed-upload flow and image references behind the `StoragePort` (R2).
**Independent of Wardrobe** (ADR 0008): Media owns `WardrobeImage`; the
wardrobe-item link is a deferred nullable column. No AI/detection.

### Readiness (docs/0015-observability.md §5)

| File                                                                                | What                                                                                                  | Status                                     |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| [`readiness.controller.ts`](../apps/api/src/modules/health/readiness.controller.ts) | `GET /api/ready` — critical (Postgres) fails → 503; optional (Redis) down → `degraded`/200 (ADR 0009) | ✅ (verified against Neon: 200 `degraded`) |
| `CachePort.ping`                                                                    | added to the cache port + Redis adapter                                                               | ✅                                         |

### Media

| File                                                                                                  | Responsibility                                                                                     | Status                    |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------- |
| [`WardrobeImage` in `schema.prisma`](../apps/api/prisma/schema.prisma)                                | user-scoped image ref + `WardrobeImageStatus`; nullable `wardrobeItemId` (no FK yet)               | ✅                        |
| [`migrations/…_slice2_media`](../apps/api/prisma/migrations/)                                         | generated migration delta                                                                          | 🟡 generated, not applied |
| [`domain/`](../apps/api/src/modules/media/domain/) + [`infra/`](../apps/api/src/modules/media/infra/) | `WardrobeImageRepository` port + Prisma adapter + in-memory fake                                   | ✅                        |
| [`media.service.ts`](../apps/api/src/modules/media/media.service.ts)                                  | `createUpload` (validated, per-user key) → `completeUpload` → `getDownloadUrl`                     | ✅                        |
| [`media.controller.ts`](../apps/api/src/modules/media/media.controller.ts)                            | `POST /media/uploads`, `POST /media/uploads/:id/complete`, `GET /media/:id/download-url` (guarded) | ✅                        |

Verified: `/api/ready` → 503 without deps; media routes guarded (401); Swagger
lists all 3 media routes + `/api/ready`. 5 Media unit tests (`InMemoryStorage` +
fake repo).

### Blocked (awaiting Neon `DATABASE_URL`)

- `prisma migrate deploy` (both migrations), schema-integrity check, and the
  end-to-end auth flow (register → login → refresh → profile → onboarding →
  consent → logout).

---

## Milestone 1 — Engineering Foundation

The goal of M1: a repository a team can build on without asking questions.
Every module below is either fully implemented (foundation plumbing) or a
deliberately empty **seam** that becomes real in a later sprint.

### Backend — `apps/api` (NestJS)

| #   | File                                                                                                   | Responsibility                                                                                                                   | Status |
| --- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1   | [`main.ts`](../apps/api/src/main.ts)                                                                   | Composition root: global `api` prefix, `ValidationPipe` (whitelist+transform), CORS, shutdown hooks, typed port/host from config | ✅     |
| 2   | [`app.module.ts`](../apps/api/src/app.module.ts)                                                       | Root module: global `ConfigModule` with **fail-fast env validation**, Prisma, Health, + 10 feature seams registered              | ✅     |
| 3   | [`infra/prisma/prisma.service.ts`](../apps/api/src/infra/prisma/prisma.service.ts)                     | Lifecycle wrapper over `PrismaClient`. **Lazy connect** (boots without Postgres), clean `$disconnect` on shutdown                | ✅     |
| 4   | [`infra/prisma/prisma.module.ts`](../apps/api/src/infra/prisma/prisma.module.ts)                       | Provides/exports `PrismaService`                                                                                                 | ✅     |
| 5   | [`modules/health/health.controller.ts`](../apps/api/src/modules/health/health.controller.ts)           | `GET /api/health` → `{status, name, version}`; dependency-free liveness                                                          | ✅     |
| 6   | [`modules/health/health.controller.spec.ts`](../apps/api/src/modules/health/health.controller.spec.ts) | Unit test for the liveness contract                                                                                              | ✅     |
| 7   | [`prisma/schema.prisma`](../apps/api/prisma/schema.prisma)                                             | Single `User` model proving conventions: UUID PK, audit timestamps, soft delete, explicit index, `@@map`                         | ✅     |

**Feature seams** — empty `@Module({})` stubs with boundary docs, registered but
carrying no logic. Each becomes real in the sprint noted:

| Module                                                                                 | Becomes real in | Status |
| -------------------------------------------------------------------------------------- | --------------- | ------ |
| [`auth`](../apps/api/src/modules/auth/auth.module.ts)                                  | Sprint 2        | 🟡     |
| [`users`](../apps/api/src/modules/users/users.module.ts)                               | Sprint 2        | 🟡     |
| [`media`](../apps/api/src/modules/media/media.module.ts)                               | Sprint 3        | 🟡     |
| [`wardrobe`](../apps/api/src/modules/wardrobe/wardrobe.module.ts)                      | Sprint 4        | 🟡     |
| [`memory`](../apps/api/src/modules/memory/memory.module.ts)                            | Sprint 5        | 🟡     |
| [`context`](../apps/api/src/modules/context/context.module.ts)                         | Sprint 6        | 🟡     |
| [`persona-core`](../apps/api/src/modules/persona-core/persona-core.module.ts)          | Sprint 7        | 🟡     |
| [`recommendations`](../apps/api/src/modules/recommendations/recommendations.module.ts) | Sprint 8        | 🟡     |
| [`notifications`](../apps/api/src/modules/notifications/notifications.module.ts)       | Sprint 9        | 🟡     |
| [`analytics`](../apps/api/src/modules/analytics/analytics.module.ts)                   | Sprint 9        | 🟡     |

### Mobile — `apps/mobile` (Expo / React Native)

| #   | File                                                                                    | Responsibility                                                                             | Status |
| --- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------ |
| 1   | [`src/App.tsx`](../apps/mobile/src/App.tsx)                                             | App root: composition only (providers + navigator + status bar), imports global CSS        | ✅     |
| 2   | [`src/providers/app-providers.tsx`](../apps/mobile/src/providers/app-providers.tsx)     | Provider stack, order-sensitive: SafeArea → TanStack Query → Navigation                    | ✅     |
| 3   | [`src/lib/query-client.ts`](../apps/mobile/src/lib/query-client.ts)                     | Shared TanStack Query client (server state); conservative defaults                         | ✅     |
| 4   | [`src/navigation/root-navigator.tsx`](../apps/mobile/src/navigation/root-navigator.tsx) | Type-safe native-stack navigator; `RootStackParamList` route map                           | ✅     |
| 5   | [`src/screens/home/home.screen.tsx`](../apps/mobile/src/screens/home/home.screen.tsx)   | Placeholder screen proving `@persona/ui` + NativeWind + nav + safe areas render end-to-end | ✅     |
| 6   | Metro / Babel / Tailwind / app config                                                   | Monorepo-aware Metro, NativeWind babel, Tailwind theme from tokens                         | ✅     |

### Packages

| Package                                     | Key files                                                                                                                                                                                                                                  | Responsibility                                                                                                                                      | Status |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| [`@persona/types`](../packages/types/src)   | [`common.ts`](../packages/types/src/common.ts), [`ai.ts`](../packages/types/src/ai.ts), [`intents.ts`](../packages/types/src/intents.ts)                                                                                                   | Pure, zero-dep domain vocabulary: `BaseEntity`/`Paginated`, AI provider + capability names, intent names (`prepare_my_day`)                         | ✅     |
| [`@persona/shared`](../packages/shared/src) | [`result.ts`](../packages/shared/src/result.ts), [`errors.ts`](../packages/shared/src/errors.ts), [`ai-gateway.ts`](../packages/shared/src/ai-gateway.ts), [`intents/agent.contract.ts`](../packages/shared/src/intents/agent.contract.ts) | Runtime contracts: `Result`/`ok`/`err`, `DomainError` hierarchy, **`IAiGateway`** interface (no adapters yet), zod agent request/response envelopes | ✅     |
| [`@persona/config`](../packages/config/src) | [`env.ts`](../packages/config/src/env.ts), [`constants.ts`](../packages/config/src/constants.ts)                                                                                                                                           | Fail-fast zod env schema (`parseServerEnv`), app constants (`APP_NAME`, `API_GLOBAL_PREFIX`, `API_VERSION`)                                         | ✅     |
| [`@persona/ui`](../packages/ui/src)         | [`tokens.ts`](../packages/ui/src/tokens.ts), [`Screen.tsx`](../packages/ui/src/components/Screen.tsx), [`Heading.tsx`](../packages/ui/src/components/Heading.tsx)                                                                          | Design tokens (color/spacing/radius/type) + two RN primitives                                                                                       | ✅     |
| `@persona/eslint-config`                    | [`index.mjs`](../packages/eslint-config/index.mjs)                                                                                                                                                                                         | Shared strict flat ESLint config (no `any`)                                                                                                         | ✅     |
| `@persona/tsconfig`                         | [`base/library/nestjs/react-native.json`](../packages/tsconfig)                                                                                                                                                                            | Shared TS base configs                                                                                                                              | ✅     |

### Tooling, infra & governance

| Area                   | Where                                                                                                                               | Status |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Monorepo orchestration | [`turbo.json`](../turbo.json), [`pnpm-workspace.yaml`](../pnpm-workspace.yaml), root [`package.json`](../package.json) scripts      | ✅     |
| Commit hygiene         | [`.husky/`](../.husky), [`commitlint.config.cjs`](../commitlint.config.cjs), lint-staged, [`.prettierrc.json`](../.prettierrc.json) | ✅     |
| CI                     | [`.github/`](../.github) — format-check, lint, typecheck, build                                                                     | ✅     |
| Local infra            | [`infra/docker-compose.yml`](../infra/docker-compose.yml) — Postgres + Redis                                                        | ✅     |
| Env template           | [`.env.example`](../.env.example)                                                                                                   | ✅     |
| Docs                   | [`docs/0001`–`0013`](.), ADRs `0001`–`0003`, RFC/ADR templates                                                                      | ✅     |
| Governance             | LICENSE, SECURITY, CONTRIBUTING, CODE_OF_CONDUCT, CODEOWNERS, Dependabot, issue/PR templates                                        | ✅     |

---

## Next up — Sprint 2 (Auth + Users)

Not started (⬜). Planned per [`0011-roadmap.md`](0011-roadmap.md):

- [ ] Auth module: sign-up, sign-in, session tokens, route guards
- [ ] Users module: `User` + `Profile` persistence, onboarding capture
- [ ] Concrete auth/session posture from [`0010-security.md`](0010-security.md)
- [ ] First real Prisma models beyond `User`

---

_Update this log in the same change that implements a feature — a row here should
never lag behind the code._
