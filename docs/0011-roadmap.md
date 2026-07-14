# 0011 — Roadmap

Status: Living document · Milestone: M0 (Engineering Foundation)

This document is the authoritative sprint plan. When a comment or doc elsewhere
disagrees about _when_ something ships, this file wins. Each sprint has a clear
deliverable and builds on the last; nothing is started before its dependencies
exist.

## Milestones at a glance

```mermaid
timeline
    title Persona delivery plan
    M0 / Sprint 1 : Engineering Foundation
    Sprint 2 : Auth + Users
    Sprint 3 : Media + AI Gateway
    Sprint 4 : Wardrobe Detection
    Sprint 5 : Style DNA
    Sprint 6 : Context
    Sprint 7 : prepare_my_day orchestration
    Sprint 8 : Feedback + Learning
    Sprint 9 : Polish + Observability
```

## M0 / Sprint 1 — Engineering Foundation

**This milestone.** No business features. The goal is a repository a team of 20
can build on without asking questions.

Delivered:

- Turborepo + pnpm monorepo; six `@persona/*` packages with single-responsibility
  charters (see [0003](./0003-architecture.md)).
- Two **compiling** apps: `mobile` (Expo/RN renders end-to-end) and `api`
  (NestJS boots, `GET /api/health` responds).
- The full documentation set (`docs/0001`–`0013`), ADRs, RFC/ADR templates, and
  root governance files.
- Database **conventions** proven by a single `User` model
  (see [0004](./0004-database.md)).
- Shared contracts: intent envelope, `IAiGateway` interface, `Result`/error
  primitives, design tokens, typed env schema.
- Local infra (`docker-compose`: Postgres + Redis), commit tooling, lint/format,
  CI, and GitHub repository config.

Explicit non-deliverables: any of the nine MVP capabilities in
[0002](./0002-product.md).

## Sprint 2 — Auth + Users

- Authentication (sign-up, sign-in, session tokens, route guards) — the Auth
  module.
- `User` + `Profile` persistence and onboarding data capture — the Users module.
- Concrete auth/session posture from [0010](./0010-security.md) specified and
  implemented.
- First real Prisma models beyond `User` land here.

## Sprint 3 — Media + AI Gateway

- Media module: signed R2 upload/download URLs, `WardrobeImage` references.
- First AI Gateway **adapters** (text + vision) behind `IAiGateway`, provider
  selected by config, with fallback and cost/latency observability
  (see [0007](./0007-ai.md)).
- BullMQ queue wired for async image processing (the M0 seam becomes real).

## Sprint 4 — Wardrobe Detection

- Vision AI turns uploaded photos into structured `WardrobeItem` records (type,
  color, material, formality) via the `structured`/`vision` capabilities.
- Wardrobe module CRUD and read surface for orchestration.

## Sprint 5 — Style DNA

- Derive `StyleProfile` from the wardrobe and early signals — the Memory module.
- Confidence scoring so the model knows how sure it is.

## Sprint 6 — Context

- Context module: weather, calendar (`Event`), and habit inference assembled
  into a situational snapshot.

## Sprint 7 — `prepare_my_day` orchestration

- Persona Core orchestrates the first end-to-end intent: build context → select
  services → call AI Gateway → rank → explain → assemble render-ready blocks.
- The `prepare_my_day` payload and response block schemas are finalized (see
  [0009](./0009-api.md)).
- This is the first full expression of the hybrid API.

## Sprint 8 — Feedback + Learning

- Feedback capture (accept/reject/rate) — Recommendations module.
- Learning loop: feedback updates `PersonaMemory` and recomputes `StyleProfile`
  so tomorrow's answer improves.

## Sprint 9 — Polish + Observability

- End-to-end polish of the daily flow; performance, empty/error states.
- Full observability: PostHog product analytics, Sentry error monitoring,
  gateway cost/latency dashboards.
- Notifications: the morning nudge via FCM.

## Backlog (post-MVP surfaces)

Documented across the architecture so today's design does not foreclose them;
none are scheduled:

- **Shopping** — gap-fill / wishlist suggestions.
- **Circles** — the relationship / social surface.
- **Travel** — multi-day and trip planning.
- **Fragrance** — scent recommendations.
- **Packing** — trip packing lists.
- **Daily Brief** — a broader morning digest beyond the outfit.

Promoting a backlog item to a sprint is a product decision recorded via the
normal process (see [0013](./0013-rfcs.md)); the roadmap is updated in the same
change.
