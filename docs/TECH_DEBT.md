# Technical Debt Register

A living, prioritized list of known debt and deferred hardening. Reviewed each
milestone. **P0** = address before the current milestone closes / correctness or
security risk now · **P1** = before public beta · **P2** = opportunistic.

Last reviewed: 2026-07-16 (comprehensive Cloudflare R2 verification).

## Fixed in this pass ✅

- **Login user-enumeration via timing** — login now runs one constant-time hash
  verification whether or not the account exists (`auth.service.ts`).
- **Rate-limit error code** — framework `429` now maps to the stable
  `RATE_LIMITED` code in the global filter (was a generic `ERROR`).
- **Auth brute-force surface** — `register`/`login` now carry a stricter
  `10/min` throttle instead of only the global `100/min`.
- **Cross-cutting test gaps** — added specs for `AllExceptionsFilter`,
  `JwtAuthGuard`, and `parseServerEnv`, plus full Supertest integration specs
  (auth journey + media) running on in-memory fakes.

## P0 — address now / before the milestone closes

| #    | Item                                          | Why it matters                                                                                                                                            | Pointer                                            |
| ---- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| P0-1 | **✅ CLOSED — DB-layer integration verified** | Migrations applied to Neon, schema integrity checked, auth journey passed **15/15** against real Postgres (2026-07-15).                                   | DB milestone                                       |
| P0-2 | **✅ CLOSED — data-retention policy defined** | Finalized in RFC 0001 (Accepted): 30-day grace/erasure, 7-day PITR, GDPR/UK-GDPR baseline. Implementation (erasure worker / export) scheduled, not built. | [RFC 0001](rfc/0001-data-retention-and-erasure.md) |

## P1 — before public beta

| #    | Item                                                                 | Why it matters                                                                                                                                                                                                                                                                                                                                                                                                                                         | Pointer                                                   |
| ---- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| P1-1 | **Throttler storage is in-memory (per-instance)**                    | Rate limits don't hold across multiple API instances; brute-force protection weakens horizontally. Move to Redis-backed storage (ioredis already present).                                                                                                                                                                                                                                                                                             | `app.module.ts` ThrottlerModule                           |
| P1-2 | **No refresh-token reuse detection**                                 | A rotated (revoked) refresh token is rejected but doesn't trigger session-family invalidation; can't detect token theft.                                                                                                                                                                                                                                                                                                                               | `auth.service.ts` refresh                                 |
| P1-3 | **No expired-session cleanup**                                       | `sessions` grows unbounded; expired/revoked rows are never pruned. Add a scheduled job (BullMQ, [0014](0014-event-architecture.md)).                                                                                                                                                                                                                                                                                                                   | Sessions                                                  |
| P1-4 | **Presigned PUT is client-trusted (size + content-type unenforced)** | Verified 2026-07-16 against real R2: the presigned PUT enforces **neither size nor content-type** — an authenticated client can PUT arbitrary bytes/type under its own key; `complete` trusts client-reported `sizeBytes`/dimensions with no R2 HEAD. Bounded blast radius (auth + per-user namespace + presigned reads). Fix: HEAD at `complete` and validate `ContentLength`/`ContentType` (or a presigned POST policy with `content-length-range`). | `media.service.ts`                                        |
| P1-5 | **OpenAPI response schemas incomplete**                              | Only auth responses have DTOs; users/media responses (Profile, WardrobeImage, download URL) lack documented schemas.                                                                                                                                                                                                                                                                                                                                   | controllers                                               |
| P1-6 | **Dual validation stacks** (zod + class-validator)                   | Two validation models; decide whether to unify on zod (`nestjs-zod`).                                                                                                                                                                                                                                                                                                                                                                                  | ADR 0007 (T3)                                             |
| P1-7 | **CI hardening**                                                     | No CodeQL/`pnpm audit` gate; Turbo cache not persisted across runs.                                                                                                                                                                                                                                                                                                                                                                                    | `.github/workflows/ci.yml`, M1 review                     |
| P1-8 | **Audit / erasure-proof store missing**                              | The erasure worker needs a tamper-evident record; entity/store undecided.                                                                                                                                                                                                                                                                                                                                                                              | ADR 0005 (deferred), [0021](0021-persona-domain-model.md) |
| P1-9 | **Promote Redis to a critical readiness dep**                        | Redis is `optional` in readiness (ADR 0009); flip it to `critical` the moment caching/queues/rate-limit storage become load-bearing (Slice 3+).                                                                                                                                                                                                                                                                                                        | `readiness.controller.ts`, ADR 0009                       |

## P2 — opportunistic

| #    | Item                                            | Why it matters                                           | Pointer                            |
| ---- | ----------------------------------------------- | -------------------------------------------------------- | ---------------------------------- |
| P2-1 | Access-token claims minimal                     | Add `iss`/`aud` (optionally `jti`) for defense-in-depth. | `token.service.ts`                 |
| P2-2 | No login lockout beyond rate limit              | Repeated failures only throttled, not locked.            | Auth                               |
| P2-3 | Tailwind token "mirror" hand-maintained         | Generate the NativeWind theme from `tokens.ts`.          | [0008](0008-design-system.md) (T2) |
| P2-4 | `exactOptionalPropertyTypes: false`             | One strict TS flag still off.                            | `packages/tsconfig/base.json`      |
| P2-5 | Env-file duplication (`.env` + `apps/api/.env`) | Two local env files; consolidate.                        | —                                  |
| P2-6 | No test-coverage threshold in CI                | Coverage isn't measured/enforced.                        | `apps/api/jest.config.js`          |

## Explicitly accepted (not debt)

- **Readiness body** is `{status, dependencies:{critical,optional}}` (ops shape),
  not the domain error envelope — intentional (ops probe, not a domain API; ADR 0009).
- **`wardrobeItemId` has no FK until Slice 3** — by design (ADR 0008); Slice 3
  adds the relation.
- **Repository/cache/storage/AI ports** — the abstractions are proportionate
  (one per owned aggregate / external dependency); the review found no
  unnecessary ones to remove.
- **R2 bucket CORS is unset** — verified 2026-07-16; not needed for the mobile
  MVP (React Native native `fetch` does not invoke CORS). Apply at web launch:
  `AllowedMethods [PUT, GET]`, `AllowedHeaders [content-type]`,
  `ExposeHeaders [ETag]`, `AllowedOrigins [<web origins>]`, `MaxAge ~3000`.
- **Presigned-URL lifetime** is 5 min (short-lived) — verified expired and
  tampered URLs are both rejected with 403.
