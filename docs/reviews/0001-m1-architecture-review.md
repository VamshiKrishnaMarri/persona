# 0001 — Milestone 1 Architecture Review

Status: **Final** · Reviewer: Founding Engineer · Date: 2026-07-11
Scope: entire repository at the close of **M1 — Engineering Foundation**, before
Sprint 2 (Auth + Users) begins.

> This is the permanent engineering review for Milestone 1. Every future
> milestone receives its own `docs/reviews/NNNN-*.md`. It is a **record and a
> recommendation set** — no code, dependencies, configuration, module boundaries,
> or CI were changed to produce it (one pre-existing typecheck fix is disclosed in
> §2). Structural changes wait for approval; see the [Approval Checklist](#18-approval-checklist).

---

## Table of contents

1. [Executive Summary](#1-executive-summary)
2. [Repository Health](#2-repository-health)
3. [Scorecard](#3-scorecard)
4. [Documentation Review](#4-documentation-review)
5. [Developer Experience](#5-developer-experience)
6. [Module Review](#6-module-review)
7. [Persona Core Review](#7-persona-core-review)
8. [AI Gateway Review](#8-ai-gateway-review)
9. [Backend Review](#9-backend-review)
10. [Mobile Review](#10-mobile-review)
11. [Database Review](#11-database-review)
12. [Security Review](#12-security-review)
13. [Dependency Audit](#13-dependency-audit)
14. [Risks](#14-risks)
15. [Technical Debt](#15-technical-debt)
16. [Recommended Improvements](#16-recommended-improvements)
17. [Trade-offs & Future Recommendations](#17-trade-offs--future-recommendations)
18. [Approval Checklist](#18-approval-checklist)

---

## 1. Executive Summary

**Verdict: this is an unusually strong engineering foundation for its stage — top
decile for a pre-feature codebase.** The thesis ("Persona is a person model, not
a wardrobe app") is stated once and then genuinely honoured by the architecture:
a thin client, a hybrid intent/REST API, an orchestration engine that owns no
data, a provider-agnostic AI boundary, and a documentation set that is treated as
the contract rather than an afterthought. Strict TypeScript, a clean acyclic
package DAG, Conventional Commits with hooks, a multi-stage non-root Dockerfile,
and complete governance are all present on day one.

It is **not yet beta-ready**, and it is not supposed to be — but the gaps that
matter are specific and closable. The three that would most damage the "years,
many engineers, millions of users" goal if left unaddressed:

1. **Tests do not gate merges.** CI runs format/lint/typecheck/build but **not
   `test`**, and the mobile app has no test setup at all. The moment business
   logic lands, regressions can merge freely. _(This is the single highest-value
   fix.)_
2. **Several security promises have no model or design behind them.** The docs
   commit to a consent ledger, token revocation, an auditable erasure proof, a
   data export, and rate limiting on the cost-bearing `POST /agent` — but there is
   no `Consent`/`Session`/`Audit` entity, no export endpoint, and no concrete
   retention window. These are fine to defer, but they must be _tracked_, because
   they are GDPR-facing.
3. **A few documented decisions are internally inconsistent** (a "Vision" service
   that is not one of the ten modules; AI vision-adapter timing that contradicts
   itself; a design-token "mirror" that only mirrors a quarter of the tokens).
   Cheap to fix now; expensive once code is built on the ambiguity.

Nothing here requires an architectural rewrite. The recommendations in §16 are
mostly _additions_ and _enforcement_, not reversals. **Recommendation: address
the P0 items (below) before or during early Sprint 2, accept the documented
plans, and proceed.**

This review also delivers **eight new specification documents** (`0014`–`0021`)
that close the documentation gaps in event architecture, observability, error
handling, caching, feature flags, performance budgets, release strategy, and —
most importantly — the **canonical domain model**.

---

## 2. Repository Health

**Gate status (verified this session):**

| Gate                    | Result                               | Command          |
| ----------------------- | ------------------------------------ | ---------------- |
| Typecheck               | ✅ pass (9/9)                        | `pnpm typecheck` |
| Lint (strict, no `any`) | ✅ pass (9/9)                        | `pnpm lint`      |
| Build (all workspaces)  | ✅ pass                              | `pnpm build`     |
| Tests                   | ✅ pass — but only **1 spec exists** | `pnpm test`      |

**Disclosure — one fix applied before this review:** the mobile app's typecheck
was failing on [`root-navigator.tsx`](../../apps/mobile/src/navigation/root-navigator.tsx)
(React Navigation v7 requires the route map to be a `type`, not an `interface`).
It was changed to a `type` with a scoped, justified `eslint-disable`. This
happened while establishing a green baseline **before** the documentation-only
directive; it is the only code change in the working tree and is called out here
for transparency.

**Structure:** the monorepo matches its own documentation exactly — `apps/{api,mobile}`,
six `packages/*`, `docs/`, `infra/`, `.github/`. No orphan files, no dead
directories, no drift between the README's claimed layout and reality.

**Overall health: green.** The foundation compiles, lints clean, builds, and is
internally consistent. The health caveats are _coverage_ (tests) and _reach_
(enforcement), not correctness.

---

## 3. Scorecard

Scores are relative to the bar for a **pre-feature foundation heading toward a
public beta**, not against a finished product. Rationale follows each.

| Dimension                |    Score     | Rationale                                                                                                                                                                                                                              |
| ------------------------ | :----------: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Architecture**         |  **9 / 10**  | Clear thesis, enforced boundaries, acyclic DAG, orchestration-engine pattern, provider abstraction. −1 for the phantom "Vision" boundary and a couple of unresolved ownership questions.                                               |
| **Documentation**        |  **9 / 10**  | Exceptional breadth and intent-as-contract discipline; now 21 numbered docs + ADRs/RFCs. −1 for the internal contradictions (§4) and a "mirror" claim that isn't.                                                                      |
| **Developer Experience** |  **8 / 10**  | One-command setup, single-source TS/lint config, fast Turbo graph, format-on-save. −2 for no test gate, `.mjs`/`.cjs` escaping format/lint, and Turbo cache not persisted in CI.                                                       |
| **Backend**              |  **8 / 10**  | Idiomatic Nest, fail-fast env, lazy Prisma, clean seams. −2 for no global exception filter/logger yet and non-type-aware ESLint (floating promises undetected).                                                                        |
| **Mobile**               |  **8 / 10**  | Correct monorepo Metro/NativeWind wiring, right provider order, thin-client discipline. −2 for zero test setup and two declared-but-unused deps.                                                                                       |
| **AI Gateway**           |  **8 / 10**  | Correct capability-not-provider abstraction, single choke point, fallback designed. −2 because it's interface-only (expected) and the `text`-only interface + vision timing needs reconciling.                                         |
| **Database**             |  **9 / 10**  | Strong conventions proven by one model; full 14-entity design documented up front. −1 for missing security-driven entities (consent/session/audit).                                                                                    |
| **Security**             |  **7 / 10**  | Genuinely privacy-first _design_ (signed URLs, no bytes in DB, per-user namespaces, erasure intent). −3 because key promises are undesigned and prod hardening (CORS, helmet, rate limiting, secret-in-Docker-context risk) is absent. |
| **Testing**              |  **4 / 10**  | Structure exists (`jest`, one spec) but no test gate, no mobile tests, no integration/e2e. The weakest dimension by design — but the one to fix first.                                                                                 |
| **Governance**           |  **9 / 10**  | ADR/RFC process, CODEOWNERS, Dependabot, templates, "no silent change" rule. −1 for single-owner CODEOWNERS and unverifiable branch protection.                                                                                        |
| **Overall**              | **8.2 / 10** | A strong, coherent foundation with a small number of high-leverage gaps.                                                                                                                                                               |

---

## 4. Documentation Review

**Strengths.** The `docs/` set is the backbone of this project and its best asset.
Docs are explicitly the contract ("code must match these docs"), decisions are
recorded (ADRs), and timing is authoritative in one place (`0011`). This review
adds eight docs (`0014`–`0021`) so the previously-missing operational specs now
exist.

**Contradictions found (should be resolved — cheap now, costly later):**

| #   | Issue                                                                                                                                                                                                            | Where                        | Recommendation                                                                                                                                                                          |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | **"Vision" is a phantom module** — listed as a domain service in `0003` and referenced in `0006` ("that is Vision"), but it is not one of the ten modules.                                                       | `0003`, `0006`               | Resolve as a **capability of the AI Gateway invoked by Persona Core**, not an 11th module. Recorded in [0021 open questions](../0021-persona-domain-model.md#open-modelling-questions). |
| D2  | **AI vision-adapter timing self-contradicts** — `0007` says vision shapes are added in Sprint 4, but its own status section + `0011` say the first adapters (text **+ vision**) land Sprint 3.                   | `0007`, `0011`               | Pick one (recommend: interface shape lands with the adapter in S3). Doc/comment fix.                                                                                                    |
| D3  | **`AI_GATEWAY` comment has three different claims** about when it binds ("Sprint 2" / "when adapters land" / roadmap S3).                                                                                        | `0007`, `ai-gateway.ts`      | Align the code comment to "when adapters land (Sprint 3)".                                                                                                                              |
| D4  | **Model count drift** — brief says "13-model", `0004` says "fourteen entities" (+`OutfitItem` join = 15 tables).                                                                                                 | brief vs `0004`              | Standardise on **14 entities (+1 join)**; used consistently in `0021`.                                                                                                                  |
| D5  | **Service naming drift** — `Recommendation` (singular, `0003` diagram) vs `Recommendations` (module).                                                                                                            | `0003`, `0006`               | Rule added in [0021](../0021-persona-domain-model.md): singular entity, plural module.                                                                                                  |
| D6  | **Design-token "mirror" isn't** — `0008` calls `tailwind.config.js` a faithful mirror of `tokens.ts`, but only ~4 of ~30 token values are mirrored, with renames (`black`→`ink`, `radius.lg`→`borderRadius.xl`). | `0008`, `tailwind.config.js` | Either generate the Tailwind theme from tokens, or scope the "mirror" claim honestly. Tracked as debt (§15).                                                                            |

**Documentation Score: 9 / 10.**

---

## 5. Developer Experience

**Strong:** `nvm use → corepack → pnpm install → docker compose up → pnpm dev`
brings up API + mobile in one command; strict single-source TS/ESLint; Prettier

- format-on-save; Turbo task graph with caching; helpful `.vscode` defaults.

**Gaps (all in §16 with fixes):**

- **No test gate** in CI or hooks (highest DX/quality risk).
- **`.mjs`/`.cjs` escape both Prettier and lint-staged** — the config files
  themselves are never formatted/checked.
- **Type-aware ESLint is off** — `no-floating-promises`/`no-misused-promises` do
  not run; a real bug class for async NestJS code.
- **Turbo cache not persisted in CI** — every push rebuilds the whole graph.
- **Node version not single-sourced** — `.nvmrc` `20.11.0` vs CI `node-version: 20`.

**Developer Experience Score: 8 / 10.**

---

## 6. Module Review

All ten MVP module seams are correctly empty (`@Module({})`) with boundary
docstrings, registered in `app.module.ts`. Boundaries and the "never touch
another module's tables" rule are sound. Assessment per module:

| Module           | Boundary verdict  | Note                                                                              |
| ---------------- | ----------------- | --------------------------------------------------------------------------------- |
| Auth             | ✅ clear          | Sole issuer/validator of sessions; needs a `Session`/revocation model (Sprint 2). |
| Users            | ✅ clear          | Owns `User` + `Profile` (+ `BodyProfile`). Good split from Auth.                  |
| Media            | ✅ clear          | Signed URLs + `WardrobeImage` refs; must not interpret content.                   |
| Wardrobe         | ✅ clear          | Owns `WardrobeItem`; must not call AI directly.                                   |
| Recommendations  | ✅ clear          | Owns `Recommendation`/`Outfit`/`Feedback`; stores, doesn't decide _how_.          |
| Memory           | ✅ clear          | Owns `PersonaMemory` + `StyleProfile` (derived). Correctly not in Users.          |
| Context          | ✅ clear          | Owns `Event` + weather/habit assembly.                                            |
| **Persona Core** | ✅ clear (see §7) | Owns no table; orchestrator. The keystone.                                        |
| Notifications    | ✅ clear          | Owns `Notification`; delivers, doesn't set content policy.                        |
| Analytics        | ✅ clear          | Emits to PostHog/Sentry; must not block request paths.                            |

**The one open boundary question: where does garment detection ("Vision") live?**
Recommendation: **not** an 11th module — it is Persona Core invoking the AI
Gateway's `vision` capability and writing results back through the Wardrobe
service. This keeps the ten-module set intact and the "Core owns no data, calls
only interfaces" rule clean. Documented in
[0021](../0021-persona-domain-model.md#open-modelling-questions).

**No module should be renamed or split** at this time — the boundaries are right.
The only naming normalisation is documentation-level (D5).

---

## 7. Persona Core Review

Persona Core is correctly framed as **an orchestration engine, not an AI model** —
the most important idea in the architecture and the easiest to get wrong. It owns
no table and depends only on interfaces. To make that concrete before Sprint 7,
the new domain doc and this review endorse naming its internal architecture (as
**documented concepts**, no implementation now):

| Concept                  | Responsibility                                                                                        | Maps to (existing)                  |
| ------------------------ | ----------------------------------------------------------------------------------------------------- | ----------------------------------- |
| **Intent Router**        | Validate `{ intent, payload }`, dispatch to the right handler; reject unknown intents at the boundary | `agent.contract.ts`, `INTENT_NAMES` |
| **Context Builder**      | Assemble the situational `Context` (weather + calendar + habits) via the Context service              | `Context` module, `contextSnapshot` |
| **Reasoning Pipeline**   | Select services → request AI **capabilities** (never providers) → rank/score candidates               | `IAiGateway`, `StyleProfile`        |
| **Response Composer**    | Turn results into ordered **render-ready blocks** + the honest rationale                              | `agentResponseSchema.blocks`        |
| **Provider abstraction** | All model access via `IAiGateway`; Core imports no vendor SDK                                         | `@persona/shared`                   |

These are **plans**, not code. They give Sprint 7 a vocabulary and keep the five
orchestration steps in `0003` from being reinvented ad hoc. Recommendation:
accept these as the intended internal shape; implement in Sprint 7.

---

## 8. AI Gateway Review

The abstraction is correct: callers depend on `IAiGateway` in `@persona/shared`,
reason in **capabilities** (`text`/`vision`/`structured`) not providers, and the
gateway is the single observability/cost choke point. Providers are config-selected
adapters with ordered fallback. This is the right design and matches
[0007](../0007-ai.md).

**Findings:**

- **Interface is `text`-only today** (`generateText`) while capabilities advertise
  `vision`/`structured`. Expected at M0, but the interface-growth plan must be
  explicit so a Sprint 3 vision adapter has a shape to implement (see D2/D3).
- **Fallback vs. retry scopes** should be documented as composing, not
  duplicating: gateway fails over _between providers within one attempt_; the
  queue retries _whole jobs_. Now captured in [0014 §6](../0014-event-architecture.md)
  and [0017 §2.4](../0017-error-handling.md).
- **Cost tracking** is designed (gateway as choke point) but needs the
  observability wiring in [0015](../0015-observability.md) to be real.
- **Streaming, rate limiting, local models** are correctly deferred; documented in
  [0007](../0007-ai.md) and cross-referenced here.

**No change to the abstraction is recommended** — it is one of the strongest parts
of the codebase. Recommendation: reconcile the interface-growth timing (D2/D3) as
a doc fix.

---

## 9. Backend Review

**Idiomatic and clean.** `main.ts` is a proper composition root (global prefix,
`ValidationPipe` whitelist+transform, CORS, shutdown hooks, typed config).
`app.module.ts` validates env fail-fast via `@persona/config`. `PrismaService`
uses lazy connect so the app boots without Postgres. Health is dependency-free.
DI, module-per-feature, and config discipline are all correct.

**Gaps to close as real endpoints arrive (Sprint 2), now specified in the new docs:**

| Area                    | Finding                                                              | Now specified in                                       |
| ----------------------- | -------------------------------------------------------------------- | ------------------------------------------------------ |
| Global exception filter | None registered; each future controller could invent error JSON      | [0017](../0017-error-handling.md) §4                   |
| Structured logging      | Built-in Nest `Logger`; no correlation IDs / pino                    | [0015](../0015-observability.md) §2                    |
| DTO/validation strategy | Two systems available (zod in shared + class-validator); no guidance | [0017](../0017-error-handling.md) §2.2; see debt T3    |
| Repository boundary     | Modules will inject `PrismaService` directly; no repository layer    | acceptable for MVP; revisit if query logic grows (§15) |
| Readiness endpoint      | Only liveness exists                                                 | [0015](../0015-observability.md) §5                    |
| Worker/BullMQ           | Documented seam only                                                 | [0014](../0014-event-architecture.md) §7               |
| Type-aware ESLint       | `no-floating-promises` etc. off                                      | §16 P1                                                 |

**Backend Score: 8 / 10.** The bones are right; what's missing is the cross-cutting
plumbing, which is now designed and lands with Sprint 2.

---

## 10. Mobile Review

**Correct where it's hard to get right:** monorepo-aware Metro (`watchFolders`,
dual `nodeModulesPaths`), NativeWind babel/tailwind wiring, the exact provider
order (`SafeAreaProvider → QueryClientProvider → NavigationContainer`), type-safe
navigation, and a genuinely thin `HomeScreen`. The server-state (TanStack Query)
vs UI-state (Zustand) split is a documented rule.

**Findings:**

- **No test setup at all** — no `jest-expo`/`@testing-library/react-native`, no
  `test` script; `turbo run test` silently skips mobile. Paired with the CI gap,
  this is the biggest mobile risk. (§16 P0/P1.)
- **Two declared-but-unused deps** — `react-hook-form` and `zustand` have zero
  imports. Aligned with the roadmap, so **keep** — but note they're forward-looking.
- **Design-token drift** (D6) — the Tailwind theme is not a true mirror of
  `tokens.ts`; risk of visual divergence as screens are built.
- **Offline posture** is correctly "ready, not first" and documented in
  [0019](../0019-performance-budget.md) §7.

**Mobile Score: 8 / 10.**

---

## 11. Database Review

**Conventions are exemplary and proven by the single `User` model:** UUID v4 PKs
(`@db.Uuid`), audit timestamps, soft delete (`deletedAt`), explicit index, snake
`@@map`. Mirrored in `@persona/types`. Lazy Prisma connect. The **full 14-entity
ER design is documented up front** — rare and valuable.

**Findings:**

- **Soft-delete enforcement is manual today.** `0004` says a Prisma extension /
  shared base query will exclude `deletedAt IS NOT NULL` "when the second
  soft-deletable model lands" (Sprint 2). **This must actually ship with the
  second model** — a forgotten filter is a data-leak/erasure bug. Flagged as risk
  R4.
- **Security-driven entities are missing** (consent, session/refresh, audit/erasure
  proof) — see §12 and [0021 open questions](../0021-persona-domain-model.md#open-modelling-questions).
- **`/settings` has no backing entity** — resolve as a view over
  `Profile.preferences` ([0021](../0021-persona-domain-model.md)).
- **`OutfitItem` join** and the singular/plural naming are normalised in `0021`.

**Database Score: 9 / 10.**

---

## 12. Security Review

**Design intent is genuinely privacy-first** ([0010](../0010-security.md)): images
in R2 with the DB holding references only, short-lived single-purpose signed URLs,
per-user key namespaces, `EXPO_PUBLIC_*`-only on the client, fail-fast secret
validation, per-user ownership authorization, soft-delete + auditable hard-delete
intent. This is a strong posture for a personal-data product.

**But several commitments are undesigned or unhardened:**

| #   | Gap                                                                                                                  | Severity            | Track                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------- |
| S1  | **Consent ledger** promised, no `Consent` entity                                                                     | High (GDPR)         | [0021](../0021-persona-domain-model.md#open-modelling-questions)                                     |
| S2  | **Token revocation** promised, no `Session`/`RefreshToken` state                                                     | High                | Sprint 2 auth design                                                                                 |
| S3  | **Auditable erasure proof** promised, no audit store                                                                 | High (GDPR)         | [0021](../0021-persona-domain-model.md#open-modelling-questions)                                     |
| S4  | **Retention windows** circularly deferred (`0004`→`0010`→neither states a number)                                    | High (GDPR)         | needs a concrete policy before beta                                                                  |
| S5  | **Data export** asserted, no endpoint/owner/sprint                                                                   | Medium              | assign a module + sprint                                                                             |
| S6  | **Rate limiting** on cost-bearing `POST /agent` hand-waved                                                           | High (cost + abuse) | [0019](../0019-performance-budget.md)/[0018](../0018-caching-strategy.md); needs `@nestjs/throttler` |
| S7  | **`enableCors()` is wide open**; no `helmet`                                                                         | Medium              | prod hardening (P1)                                                                                  |
| S8  | **Docker build leaks context** — no root `.dockerignore`; `COPY . .` bakes `.git`/`node_modules`/`.env` into a layer | High                | P0 config fix                                                                                        |
| S9  | **No SAST / `pnpm audit`** gate in CI                                                                                | Medium              | P1                                                                                                   |

None are M0 defects (no auth/AI exists yet), but S1–S4 are **GDPR-facing** and S6/S8
are concrete risks. **Recommendation:** treat S8 as P0 (secret-leak surface),
S1–S4/S6 as Sprint-2 design blockers, and record a retention policy explicitly.

**Security Score: 7 / 10** (design 9, current hardening/coverage 5).

---

## 13. Dependency Audit

Full audit performed across all `package.json` files. **Headline: clean, no
version skew, permissive licences only (MIT/Apache-2.0/ISC), correct Expo
pinning, matching Prisma client/CLI.** Selected findings (all **held** — no
dependency change this pass):

| #    | Finding                                                                            | Verdict                                                                                         |
| ---- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| DEP1 | `@types/express@^5` but NestJS 10 runs Express **4**                               | Pin `^4.17.x` (type drift)                                                                      |
| DEP2 | `REDIS_URL` **required** in env schema, but **no Redis client installed** anywhere | Make optional until consumed, **or** install `ioredis`+`bullmq` when the queue lands (Sprint 3) |
| DEP3 | `react-hook-form` + `zustand` declared, **zero imports**                           | Keep (roadmap-aligned); note as forward-looking                                                 |
| DEP4 | Dual validation stacks: **zod** (shared) + **class-validator/transformer** (Nest)  | Consider `nestjs-zod` to unify on zod (see debt T3)                                             |
| DEP5 | `@types/node@^22` vs Node **20** runtime                                           | Align to `^20.x`                                                                                |
| DEP6 | All `@nestjs/*` one major behind (10 vs 11)                                        | Fine; schedule the 11 upgrade before feature weight compounds                                   |
| DEP7 | `ts-jest`                                                                          | Optional: `@swc/jest` for faster API tests                                                      |

No dependency is unjustified; nothing is recommended for outright removal. The
only _decisions_ needed are DEP2 (Redis coupling) and DEP4 (validation strategy),
both of which touch architecture and therefore warrant an RFC.

---

## 14. Risks

Ordered by expected impact if left unaddressed.

| #   | Risk                                                                                                                       | Likelihood | Impact | Mitigation                                                            |
| --- | -------------------------------------------------------------------------------------------------------------------------- | :--------: | :----: | --------------------------------------------------------------------- |
| R1  | **Tests never gate merges** → regressions ship freely once features start                                                  |    High    |  High  | Add `test` to CI + mobile test setup (P0/P1)                          |
| R2  | **GDPR promises undesigned** (consent/session/audit/retention/export) surface late, forcing schema churn on live user data |   Medium   |  High  | Design in Sprint 2; models via RFC (§12)                              |
| R3  | **Docker context leak** bakes `.env`/`.git` into an image layer                                                            |   Medium   |  High  | Root `.dockerignore` (P0)                                             |
| R4  | **Soft-delete filter forgotten** on the 2nd model → deleted/erased rows leak into reads                                    |   Medium   |  High  | Ship the Prisma extension _with_ model #2                             |
| R5  | **AI cost blowout** — no rate limiting / dedupe on `POST /agent`                                                           |   Medium   |  High  | Throttler + single-flight cache ([0018](../0018-caching-strategy.md)) |
| R6  | **Doc contradictions** (Vision, vision-timing, token mirror) get built into code                                           |   Medium   | Medium | Resolve doc fixes (§4) before Sprint 3–4                              |
| R7  | **GitHub handle mismatch** (`@VamshiKrishnaMarri` vs committer) breaks CODEOWNERS routing + advisory/changelog links       |   Medium   | Medium | Verify/fix handle                                                     |
| R8  | **Single-owner CODEOWNERS + unverifiable branch protection** → review bottleneck / unenforced gates                        |   Medium   | Medium | Per-area owners; confirm branch protection in GitHub settings         |
| R9  | **Floating promises undetected** (non-type-aware ESLint) in async Nest code                                                |   Medium   | Medium | Enable `strictTypeChecked` for `apps/api`                             |

---

## 15. Technical Debt

Debt is low and mostly _deferred-by-design_, but tracked so it isn't forgotten.

| #   | Debt                                                           | Origin          | Suggested payoff                             |
| --- | -------------------------------------------------------------- | --------------- | -------------------------------------------- |
| T1  | Only one test in the repo; no integration/e2e; mobile untested | M0 scope        | Sprint 2 onward, per feature                 |
| T2  | Design-token "mirror" duplicated by hand (D6)                  | `0008`          | Generate Tailwind theme from `tokens.ts`     |
| T3  | Two validation systems (zod + class-validator)                 | Nest defaults   | RFC: unify on zod (`nestjs-zod`)             |
| T4  | `.mjs`/`.cjs` unformatted/unlinted                             | glob gaps       | Extend Prettier + lint-staged globs          |
| T5  | Turbo cache rebuilt every CI run                               | CI config       | `actions/cache` for `.turbo` or remote cache |
| T6  | `exactOptionalPropertyTypes: false` — one strict flag off      | `tsconfig/base` | Enable before codebase grows                 |
| T7  | Env-file duplication (`.env` + `apps/api/.env`, both read)     | convenience     | Consolidate to one root `.env`               |
| T8  | Backlog flags/entities documented but code-absent              | intentional     | Remove/adjust if a surface is de-scoped      |

---

## 16. Recommended Improvements

**All items below are recommendations. None were applied. Code/config/CI changes
wait for approval; doc fixes are proposed, not yet made.**

Priority: **P0** = do before/at the start of Sprint 2; **P1** = during Sprint 2;
**P2** = before public beta.

### P0 — foundation-critical

1. **Add a root `.dockerignore`** mirroring `apps/api/.dockerignore` (stops
   `.git`/`node_modules`/`.env` entering the build context). _(config)_ — R3/S8.
2. **Add `pnpm turbo run test` to CI** as a required gate. _(CI)_ — R1.
3. **Resolve the documentation contradictions** D1–D6 (Vision ownership, vision
   timing, `AI_GATEWAY` comment, model count, naming, token mirror). _(docs)_ — R6.

### P1 — during Sprint 2

4. **Stand up mobile testing** (`jest-expo` + `@testing-library/react-native` +
   `test` script). _(deps/config)_ — R1.
5. **Enable type-aware ESLint for `apps/api`** (`strictTypeChecked` +
   `projectService`) to catch floating/misused promises. _(config)_ — R9.
6. **Register the global exception filter + structured logging** per
   [0017](../0017-error-handling.md)/[0015](../0015-observability.md). _(code)_
7. **Single-source Node** (`node-version-file: .nvmrc` in CI; pin Dockerfile base).
   _(CI/Docker)_ — R7-adjacent.
8. **Design the Sprint-2 security models** — `Session`/refresh + revocation,
   `Consent` ledger; write the auth design doc; **state a retention policy**.
   _(docs + RFC)_ — R2/S1–S4.
9. **Decide `REDIS_URL` coupling** (DEP2) and **validation strategy** (DEP4) via
   RFC. _(deps/RFC)_
10. **Cover `.mjs`/`.cjs`** in Prettier + lint-staged; **verify the GitHub
    handle**; **add `docker` to Dependabot**. _(config)_ — T4/R7.

### P2 — before public beta

11. **Rate limiting** (`@nestjs/throttler`) + `helmet` + scoped CORS; single-flight
    on `POST /agent`. _(code/deps)_ — R5/S6/S7.
12. **CI security scanning** (CodeQL + `pnpm audit`) and **Turbo cache** in CI.
    _(CI)_ — S9/T5.
13. **Data export** endpoint + owner + sprint. _(design)_ — S5.
14. **Per-area CODEOWNERS** + confirm branch protection. _(governance)_ — R8.
15. **Persist `.turbo` cache**, adopt observability wiring, wire performance
    budgets as progressive CI checks. _(CI/code)_

### Documentation delivered in this pass (additive, done)

`0014-event-architecture`, `0015-observability`, `0016-feature-flags`,
`0017-error-handling`, `0018-caching-strategy`, `0019-performance-budget`,
`0020-release-strategy`, `0021-persona-domain-model`, and this review.

### Proposed: documentation reorganization (recommend-first, **not** done)

The current flat `docs/NNNN-*.md` scheme works but will not scale to years of
docs. Proposed hierarchy (per the requested taxonomy) — **executed only on
approval**, as one atomic PR that also rewrites every cross-link, the `docs/README`
index, `DECISIONS.md`, `CHANGELOG` links, and `IMPLEMENTATION.md`:

| Target folder        | Moves here                                                                                                                                  | Numbering                           |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `docs/product/`      | `0002-product`, `0011-roadmap`                                                                                                              | renumber per-folder or keep + index |
| `docs/architecture/` | `0001-foundation`, `0003-architecture`, `0009-api`, `0014-event-architecture`, `0021-persona-domain-model`                                  | per-folder                          |
| `docs/backend/`      | `0006-backend`, `0017-error-handling`                                                                                                       | per-folder                          |
| `docs/mobile/`       | `0005-mobile`                                                                                                                               | per-folder                          |
| `docs/database/`     | `0004-database`                                                                                                                             | per-folder                          |
| `docs/ai/`           | `0007-ai`                                                                                                                                   | per-folder                          |
| `docs/security/`     | `0010-security`                                                                                                                             | per-folder                          |
| `docs/design/`       | `0008-design-system`                                                                                                                        | per-folder                          |
| `docs/operations/`   | `0012-development`, `0015-observability`, `0016-feature-flags`, `0018-caching-strategy`, `0019-performance-budget`, `0020-release-strategy` | per-folder                          |
| `docs/reviews/`      | this file (already here)                                                                                                                    | `0001…`                             |
| `docs/rfcs/`         | rename from `docs/rfc/`                                                                                                                     | keep                                |
| `docs/adrs/`         | rename from `docs/adr/`                                                                                                                     | keep                                |

**Decision needed:** (a) global vs per-folder numbering, and (b) whether to keep
the `NNNN-` prefixes at all once folders convey topic. **Recommendation:** drop the
global number prefix inside topic folders (use kebab names, e.g.
`architecture/domain-model.md`), keep sequential numbering only for `reviews/`,
`rfcs/`, `adrs/` where order matters. This is a structural change → **awaiting
approval** (§18). Until approved, all docs remain flat.

---

## 17. Trade-offs & Future Recommendations

**Trade-offs consciously accepted (endorsed):**

- **Hybrid API** (`POST /agent` + REST) — two surfaces to learn, and `/agent`
  isn't HTTP-cacheable, in exchange for server-side orchestration and a thin
  client. Correct call (ADR [0003](../adr/0003-hybrid-intent-api.md)); caching is
  handled at the app layer ([0018](../0018-caching-strategy.md)).
- **Turborepo doesn't enforce boundaries** — charters/DAG are enforced in review
  and ESLint, not the tool. Acceptable; consider ESLint import-boundary rules to
  make the DAG machine-enforced (future).
- **Full 14-entity design up front** — risks over-design, but the "no
  over-engineering" principle is respected because only `User` is _built_. The
  design is a map, not code.
- **Interface-only AI gateway** — zero AI functionality today, in exchange for a
  stable contract everything else can be written against. Right for M0.

**Future recommendations (post-MVP, documented not scheduled):**

- Machine-enforce the dependency DAG via ESLint import rules.
- Generate the Tailwind theme and, later, OpenAPI/types from single sources.
- Adopt OpenTelemetry once traffic justifies it ([0015](../0015-observability.md) §8).
- Introduce a repository layer only if module query logic outgrows direct Prisma.
- Revisit `Nx` vs `Turborepo` only if boundary enforcement becomes painful (would
  be a new ADR).

---

## 18. Approval Checklist

Please approve items to move from **recommended** to **actioned**. Nothing below
is done yet; each is a separate, reviewable change.

**A. Accept the new documentation (already written this pass)**

- [ ] Accept `0014`–`0021` and this review as the M1 documentation baseline.
- [ ] Approve updating the `docs/README` index to list the new docs _(additive; awaiting your go-ahead)_.

**B. Resolve documentation contradictions (doc-only)**

- [ ] D1 Vision = AI-Gateway capability (not an 11th module).
- [ ] D2/D3 vision-adapter timing + `AI_GATEWAY` comment aligned to Sprint 3.
- [ ] D4 standardise on "14 entities (+1 join)".
- [ ] D5 singular-entity / plural-module naming.
- [ ] D6 fix or re-scope the design-token "mirror" claim.

**C. P0 structural/config changes (need approval)**

- [ ] Add root `.dockerignore` (S8/R3).
- [ ] Add `test` gate to CI (R1).

**D. Sprint-2 design work (need approval to start)**

- [ ] Auth/session/consent models + auth design doc; state a retention policy (R2/S1–S4).
- [ ] RFC: `REDIS_URL` coupling (DEP2).
- [ ] RFC: validation strategy — unify on zod (DEP4/T3).

**E. Documentation reorganization (structural — explicit approval)**

- [ ] Approve the folder taxonomy in §16 and the numbering decision.
- [ ] Approve executing it as one atomic PR (moves + link rewrites) — or defer.

**F. Proceed**

- [ ] Approve starting **Sprint 2 (Auth + Users)** once A–D are agreed.

---

## Appendix — evidence

This review was produced from a full read of the source (`apps/*`, `packages/*`,
configs, `docs/*`) plus three focused audits: a dependency audit across all
`package.json` files, a CI/config/governance sweep, and a digest of the existing
design docs. Findings were cross-checked against the code before inclusion.
Locked decisions and terminology are catalogued in
[0021 — Domain Model](../0021-persona-domain-model.md).
