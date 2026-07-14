# 0006 — Backend

Status: Living document · Milestone: M0 (Engineering Foundation)

The Persona backend is a **NestJS** application (`apps/api`). It is the
orchestration API: it owns all business logic, talks to Postgres via Prisma, and
calls AI providers only through the AI Gateway interface. This document defines
its composition, its module boundaries, and the shared infrastructure.

## Composition root

`src/main.ts` is the composition root. It wires global concerns and nothing
else — business logic never lives here.

- Global route prefix `api` (`app.setGlobalPrefix(API_GLOBAL_PREFIX)`), so every
  route is served under `/api` (see [0009](./0009-api.md)).
- A global `ValidationPipe({ whitelist: true, transform: true })` — request DTOs
  are validated and stripped of unknown properties, and payloads are transformed
  to their typed classes.
- CORS enabled; shutdown hooks enabled (`enableShutdownHooks`) so Prisma
  disconnects cleanly.
- Host/port read from the validated config (`API_HOST`, `API_PORT`).

`src/app.module.ts` is the root module. It:

- Registers `ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env',
'../../.env'], validate: parseServerEnv })` — see fail-fast env validation
  below.
- Registers `PrismaModule` (global) and `HealthModule`.
- Registers every MVP feature module as an independent seam. In M0 these modules
  are empty by design (principle 11, "no TODO-driven development" — the seams are
  documented, not stubbed with rotting TODOs).

## Fail-fast environment validation

Environment variables are validated **once, at startup**, against the schema in
`@persona/config` (`packages/config/src/env.ts`). `ConfigModule` is given
`parseServerEnv` as its `validate` function; if any required variable is missing
or malformed, the process throws a formatted error listing every problem and
**refuses to boot**. `undefined` never leaks into runtime.

Only the variables needed to boot the M0 foundation are required
(`NODE_ENV`, `API_PORT`, `API_HOST`, `DATABASE_URL`, `REDIS_URL`). Provider
secrets (AI, R2, Sentry, FCM) are added to the schema in the sprint that
consumes them. Nothing in the app reads `process.env` directly — the typed
`ServerEnv` from `ConfigService` is the only access path.

## PrismaService

`src/infra/prisma/prisma.service.ts` is a thin lifecycle wrapper around
`PrismaClient`, exposed through a **global** `PrismaModule` so any feature module
can inject it.

- **Lazy connect.** It deliberately does **not** eagerly `$connect` on init.
  `PrismaClient` connects on first query, so the API boots even when Postgres is
  unavailable — important for M0 and for fast local starts.
- **Clean disconnect.** `onModuleDestroy` calls `$disconnect`, paired with the
  app's shutdown hooks.

Feature modules inject `PrismaService`; they never instantiate their own client.

## Module-per-feature

The backend is organized one module per feature. Each module owns a **bounded
responsibility** and a matching slice of the database. The cardinal rule:

> **A module never reaches into another module's tables or internals.**
> Cross-module needs go through the owning module's service (an in-process port),
> never through a shared query. This keeps modules independently understandable
> and replaceable (principles 3 and 15 in [0001](./0001-foundation.md)).

### MVP modules

| Module              | Bounded responsibility                                                                                                                        | Must NOT                                                                                                                                                                                     |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Auth**            | Authenticate identity; issue and validate sessions/tokens; guard routes.                                                                      | Store profile/preference data (that is Users); reach into other modules' tables.                                                                                                             |
| **Users**           | Own the `User` and `Profile` records; account lifecycle; onboarding data.                                                                     | Perform authentication; own wardrobe/recommendation data.                                                                                                                                    |
| **Media**           | Issue signed upload/download URLs; manage image objects in R2 and `WardrobeImage` references.                                                 | Interpret image content (that is the AI Gateway's `vision` capability, invoked by Persona Core — see [ADR 0004](./adr/0004-vision-as-ai-gateway-capability.md)); store domain images inline. |
| **Wardrobe**        | Own `WardrobeItem` records; item CRUD; expose the wardrobe to orchestration.                                                                  | Call AI directly; own recommendation logic.                                                                                                                                                  |
| **Recommendations** | Own `Recommendation`, `Outfit`, and `Feedback`; persist daily answers and reactions.                                                          | Decide _how_ to build a recommendation (that is Persona Core); read wardrobe tables directly.                                                                                                |
| **Memory**          | Own `PersonaMemory` and `StyleProfile`; turn feedback into an evolving person model (learning).                                               | Own recommendations; call AI providers directly.                                                                                                                                             |
| **Context**         | Assemble situational context: weather, calendar (`Event`), habits.                                                                            | Own identity or wardrobe data; make recommendations.                                                                                                                                         |
| **Persona Core**    | The orchestration engine for `POST /agent`: build context, select services, call the AI Gateway, rank, explain, assemble render-ready blocks. | Contain an AI model; depend on a concrete provider SDK; own any table (it composes other modules' services).                                                                                 |
| **Notifications**   | Own `Notification` records; deliver push via FCM (the morning nudge, learning updates).                                                       | Decide message content policy for other domains (they request a notification).                                                                                                               |
| **Analytics**       | Emit product events to PostHog; error reporting to Sentry.                                                                                    | Block request paths; own domain data.                                                                                                                                                        |

### Persona Core is the conductor

Persona Core is special: it owns **no table**. It depends only on the other
modules' service interfaces and on the `IAiGateway` interface from
`@persona/shared`. It builds context (via Context), reads the person's data (via
Users/Wardrobe/Memory service ports), asks the AI Gateway for a capability,
ranks the result, generates the explanation, and returns the response. This is
why it is testable with fakes and free of vendor lock-in (see
[0003](./0003-architecture.md) and [0007](./0007-ai.md)).

### Future modules (documented, not implemented)

These are named so their boundaries are anticipated; no MVP sprint delivers
them (see [0011](./0011-roadmap.md)):

- **Shopping** — gap-fill and wishlist suggestions.
- **Circles** — the relationship/social surface.
- **Travel** — multi-day and trip planning.
- **Fragrance** — scent recommendations.

## The queue: a documented seam

Persona uses **BullMQ on Redis** for background work (AI processing of uploaded
images, learning recomputation, notification dispatch, GDPR hard-delete jobs).

In M0 the queue is a **documented seam, not wired in**. `REDIS_URL` is validated
at boot and Redis runs in local infra, but no queues or workers are registered
yet. Queue wiring lands with the first async workload (Media/AI, Sprint 3). The
seam is documented rather than stubbed so we do not merge dead code (principle 12,
"no over-engineering").

## Health

`GET /api/health` (`HealthController`) is a dependency-free liveness endpoint
returning `{ status: 'ok', name, version }`. It reports process health without
requiring Postgres or Redis. A readiness endpoint (with dependency checks) is
added when those dependencies become load-bearing.

## Testing

The test layout is defined in [0012](./0012-development.md). In M0 the structure
exists (`jest --passWithNoTests`) but no business tests are written, because
there is no business logic yet. Modules are designed to be tested in isolation:
services depend on injected interfaces, so the AI Gateway and cross-module ports
are faked in unit tests.
