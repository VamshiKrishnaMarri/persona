# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added — Slice 4: Vision Intelligence (behind a feature flag)

- **AI Gateway vision boundary** — `IAiGateway.analyzeImage` (`vision` +
  `structured`) added to `@persona/shared`; a config-selected binding
  (`AI_VISION_PROVIDER`) with a deterministic **`stub` adapter**. The production
  provider stays **unlocked** pending a benchmark (ADR 0011).
- **Five-stage garment-analysis pipeline** orchestrated by **Persona Core**
  (ADR 0004), off the request path via a `JobQueue` port (in-process adapter):
  image-quality gate → **detection** (reusable Detection Report) → **extraction**
  (separate contract) → **Persona normalization & validation** (anti-corruption
  to RFC 0002 vocabulary) → persist suggestions.
- **Human-verified persistence** — analysis writes only `WardrobeItem.aiMetadata`
  (suggestions) + the image's structured `detectionMeta`; canonical columns are
  written **only** by `POST /wardrobe/items/:id/verify`. AI never bypasses
  verification and **raw provider output is never persisted**.
- **AI provenance** (provider, model, detection/prompt/normalization versions,
  timestamp) recorded with every analysis; versioned `aiMetadata` envelope.
- **Benchmark harness + golden evaluation dataset** to score providers by
  per-attribute accuracy, latency, and token cost.
- `POST /api/v1/analysis/garment` (feature-flagged via `VISION_ENABLED`, 202 +
  async). Verified 11/11 against real Neon. No recommendations/shopping/Persona Brain.

### Added — Slice 3: Wardrobe

- **Wardrobe domain** (RFC 0002) — `WardrobeItem` with shape-based `category`
  enum + free `subcategory`, multi-valued colors/materials (JSON +
  indexed `primaryColorFamily`), pattern/brand/size, `seasons[]`/`occasions[]`,
  formality, condition, favourite, active/archived status, provenance, wear
  aggregates, and an `aiMetadata` column (empty until Slice 4).
- **CRUD REST API** under `/api/v1/wardrobe/items` — create, list
  (filter by category/status/favourite + pagination), get one (with images),
  update (incl. archive/favourite), soft delete. Guarded and user-scoped; built
  to Clean Architecture (repository port + Prisma adapter, thin controller).
- **Image linking** — link/unlink an uploaded `WardrobeImage` to an item; the FK
  lives on the Media-owned image and Wardrobe drives the link one-directionally
  (ADR 0008). Prisma migration adds `wardrobe_items`, nine enums, and the
  `wardrobe_images` FK (`onDelete: SetNull`).
- Unit + integration tests (71 specs / 13 suites); full flow **verified 11/11
  against real Neon**. No Vision, recommendations, or outfits (deferred).

## [0.2.0] - 2026-07-16

### Added — Infrastructure Milestone (Auth · Users · Media · hardening)

- **Auth + Users (Slice 1)** — registration, login, and rotating, revocable
  refresh sessions (Argon2id, `@nestjs/jwt`); JWT guard; profile, onboarding, and
  a consent ledger. Repository ports + Prisma adapters (ADR 0006); `Session` +
  `Consent` models (ADR 0005).
- **Media (Slice 2)** — signed Cloudflare R2 upload/download URLs and
  `WardrobeImage` references, independent of Wardrobe (ADR 0008); upload validation.
- **Shared infrastructure behind interfaces** — pino structured logging with
  correlation IDs, a global exception filter + stable error envelope, `CachePort`
  (Redis), `StoragePort` (R2), helmet, rate limiting, URI versioning, and
  Swagger/OpenAPI.
- **Readiness** — `/api/ready` with critical-vs-optional dependency
  classification (ADR 0009); `/api/health` unchanged.
- **Engineering quality** — timing-safe login, `RATE_LIMITED` code, stricter auth
  throttling, a Supertest integration suite (auth journey + media) on in-memory
  fakes, and cross-cutting unit tests.
- **Verified against real infrastructure** — Prisma migrations applied to Neon,
  schema integrity checked, the full auth journey passed **15/15** against real
  Postgres, and the Cloudflare R2 signed-upload round-trip verified byte-for-byte.
- **Decisions & policy** — ADRs 0004–0009 accepted; **RFC 0001 (data retention &
  erasure)** and **RFC 0002 (wardrobe domain)** accepted; ADR 0010 (AI-native
  orchestration) proposed. P0-1 and P0-2 technical debt closed.

No Vision AI, recommendations, or agent orchestration — deferred by the roadmap.

## [0.1.0] - 2026-07-14

### Added — Foundation + Slice 1 bootstrap

- First commit of the engineering foundation and the Auth + Users vertical slice
  (see 0.2.0 for the complete infrastructure milestone), plus the expanded
  documentation set (`docs/0014`–`0021`) and the M1 architecture review.

## [0.0.0] - 2026-07-11

### Added — Milestone 1: Engineering Foundation

- **Monorepo** using Turborepo + pnpm workspaces.
- **`apps/api`** — NestJS application that boots and serves `GET /api/health`,
  with bounded, empty feature-module seams (Auth, Users, Media, Wardrobe,
  Recommendations, Memory, Context, Persona Core, Notifications, Analytics),
  fail-fast environment validation, and a lazy Prisma data-access layer.
- **`apps/mobile`** — Expo / React Native app that boots, with monorepo-aware
  Metro, NativeWind, React Navigation, and TanStack Query wired.
- **Packages** — `ui`, `shared`, `types`, `config`, `eslint-config`, `tsconfig`,
  each with a single, documented responsibility.
- **Database** — Prisma + PostgreSQL configured; minimal `User` model
  demonstrating UUID, audit-timestamp, and soft-delete conventions.
- **Tooling** — strict TypeScript, flat ESLint (no `any`), Prettier, Husky,
  lint-staged, and commitlint (Conventional Commits).
- **CI** — GitHub Actions running format-check, lint, typecheck, and build.
- **Infrastructure** — docker-compose for local Postgres + Redis; production
  Dockerfile for the API.
- **Documentation** — `docs/0001`–`docs/0013`, ADRs, and RFC/ADR templates.
- **Governance** — issue/PR templates, CODEOWNERS, Dependabot, label taxonomy,
  and repository policy documents.

No business features are included in this milestone by design.

[Unreleased]: https://github.com/VamshiKrishnaMarri/persona/compare/v0.2.0-infrastructure...HEAD
[0.2.0]: https://github.com/VamshiKrishnaMarri/persona/compare/v0.1.0-foundation...v0.2.0-infrastructure
[0.1.0]: https://github.com/VamshiKrishnaMarri/persona/compare/v0.0.0...v0.1.0-foundation
[0.0.0]: https://github.com/VamshiKrishnaMarri/persona/releases/tag/v0.0.0
