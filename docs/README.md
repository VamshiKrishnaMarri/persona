# Persona Documentation

Persona is an AI-powered Lifestyle Companion — a mobile app and orchestration
backend that helps people prepare for their day with confidence. This directory
is the **source of truth** for how Persona is built. Code must match these docs;
where they disagree, the docs are the contract (see
[principle 2](./0001-foundation.md), "documentation before code").

Read them in order for onboarding; jump directly by topic once you know the map.

## Numbered documents

| #    | Document                                           | What it covers                                                                                                         |
| ---- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 0001 | [Foundation](./0001-foundation.md)                 | What Persona is, the mission, the vision surfaces, and the 15 guiding engineering principles.                          |
| 0002 | [Product](./0002-product.md)                       | The MVP: one question — "What should I wear today?" — its scope, user journey, and non-goals.                          |
| 0003 | [Architecture](./0003-architecture.md)             | Monorepo, apps, six package charters, the dependency DAG, the hybrid API, and Persona Core as an orchestration engine. |
| 0004 | [Database](./0004-database.md)                     | PostgreSQL + Prisma conventions, the M0 `User` model, the full long-term ER design, and GDPR erasure.                  |
| 0005 | [Mobile](./0005-mobile.md)                         | Expo/RN client: feature-first structure, state split, Metro/NativeWind wiring, the thin-client rule.                   |
| 0006 | [Backend](./0006-backend.md)                       | NestJS: module-per-feature boundaries, PrismaService, fail-fast env, the queue seam.                                   |
| 0007 | [AI](./0007-ai.md)                                 | The provider-agnostic AI Gateway, capability model, fallback chains, and observability.                                |
| 0008 | [Design System](./0008-design-system.md)           | The technology-company aesthetic, the full token scale, and how tokens mirror into NativeWind.                         |
| 0009 | [API](./0009-api.md)                               | The hybrid API: the `POST /agent` intent envelope, REST CRUD, versioning, and the error model.                         |
| 0010 | [Security & Privacy](./0010-security.md)           | Privacy-first posture, image handling, GDPR erasure, secrets, auth posture, threat-model checklist.                    |
| 0011 | [Roadmap](./0011-roadmap.md)                       | Milestones and sprints, from M0 Foundation through Sprint 9, plus the backlog.                                         |
| 0012 | [Development](./0012-development.md)               | Developer guide: prerequisites, setup, Turborepo task graph, env strategy, commits, PR flow, testing.                  |
| 0013 | [RFCs & ADRs](./0013-rfcs.md)                      | When and how to write RFCs and ADRs, their lifecycle, and the "never change silently" rule.                            |
| 0014 | [Event Architecture](./0014-event-architecture.md) | Domain events, producers/consumers, payloads, the outbox pattern, retries, idempotency, BullMQ topology.               |
| 0015 | [Observability](./0015-observability.md)           | Structured logging, correlation IDs, metrics, tracing, health/readiness, Sentry, PostHog, OTel readiness.              |
| 0016 | [Feature Flags](./0016-feature-flags.md)           | Flag taxonomy, backlog-surface flags (default off), server-authoritative evaluation, staged rollout.                   |
| 0017 | [Error Handling](./0017-error-handling.md)         | `Result` vs throw, error taxonomy, the stable codes/envelope, global exception filter, retry policy.                   |
| 0018 | [Caching Strategy](./0018-caching-strategy.md)     | Redis roles, key naming, per-cache boundaries, invalidation, erasure, stampede protection.                             |
| 0019 | [Performance Budget](./0019-performance-budget.md) | Measurable targets/ceilings for API, mobile, AI, DB, bundle, battery, offline.                                         |
| 0020 | [Release Strategy](./0020-release-strategy.md)     | Trunk-based branching, SemVer per artefact, release/rollback/hotfix, beta→GA.                                          |
| 0021 | [Domain Model](./0021-persona-domain-model.md)     | The canonical business vocabulary: every concept's purpose, ownership, lifecycle, relationships.                       |

## Milestone reviews

Each milestone receives a permanent engineering review in [`reviews/`](./reviews/).

| Review | Subject                                                                          |
| ------ | -------------------------------------------------------------------------------- |
| 0001   | [M1 Architecture Review](./reviews/0001-m1-architecture-review.md)               |
| 0002   | [AI-Native Architecture Review](./reviews/0002-ai-native-architecture-review.md) |
| 0003   | [Vision Pipeline Design Review](./reviews/0003-vision-pipeline-design.md)        |

## Design

Design implementation reviews live in [`design/`](./design/) — the approved
mockups are the visual source of truth; see
[design/0001](./design/0001-mobile-design-implementation.md).

## Product

Per-feature product specs (user goal, metrics, analytics, edge cases, DoD) live
in [`product/`](./product/) — e.g. the
[Wardrobe Experience](./product/wardrobe-experience.md).

## Product validation

Pre-beta validation artifacts live in [`validation/`](./validation/) — usability
study + success metrics, the wardrobe analytics event catalog, the Vision
evaluation dashboard, and the [Beta Readiness Checklist](./validation/0004-beta-readiness-checklist.md).

## Architecture Decision Records

| ADR  | Title                                                                                             |
| ---- | ------------------------------------------------------------------------------------------------- |
| —    | [ADR template](./adr/0000-template.md)                                                            |
| 0001 | [Record architecture decisions](./adr/0001-record-architecture-decisions.md)                      |
| 0002 | [Monorepo with Turborepo + pnpm](./adr/0002-monorepo-turborepo-pnpm.md)                           |
| 0003 | [Hybrid intent API (`POST /agent` + REST)](./adr/0003-hybrid-intent-api.md)                       |
| 0004 | [Vision as an AI Gateway capability](./adr/0004-vision-as-ai-gateway-capability.md)               |
| 0005 | [Session and Consent entities](./adr/0005-session-and-consent-entities.md)                        |
| 0006 | [Repository ports with Prisma adapters](./adr/0006-repository-ports-and-prisma-adapters.md)       |
| 0007 | [Sprint 2 dependency baseline & DTO validation](./adr/0007-sprint2-dependency-baseline.md)        |
| 0008 | [WardrobeImage is Media-owned, user-scoped](./adr/0008-wardrobe-image-media-owned.md)             |
| 0009 | [Readiness: critical vs optional dependencies](./adr/0009-readiness-dependency-classification.md) |
| 0010 | [AI-native intent orchestration](./adr/0010-ai-native-intent-orchestration.md) (Proposed)         |
| 0011 | [Vision pipeline: async, human-verified detection](./adr/0011-vision-pipeline.md) (Accepted)      |

A one-line index of all decisions lives in the root
[`DECISIONS.md`](../DECISIONS.md).

## Requests for Comments

| RFC  | Title                                                                                  |
| ---- | -------------------------------------------------------------------------------------- |
| —    | [RFC template](./rfc/0000-template.md)                                                 |
| 0001 | [Data Retention & Erasure Policy](./rfc/0001-data-retention-and-erasure.md) (Accepted) |
| 0002 | [Wardrobe Domain Model](./rfc/0002-wardrobe-domain-model.md) (Accepted)                |

## Governance

Repository-level governance lives at the root:

- [`GETTING_STARTED.md`](../GETTING_STARTED.md) — run the mobile app on a simulator (macOS).
- [`CONTRIBUTING.md`](../CONTRIBUTING.md) — how to contribute.
- [`CODE_OF_CONDUCT.md`](../CODE_OF_CONDUCT.md) — expected conduct.
- [`SECURITY.md`](../SECURITY.md) — responsible disclosure.
- [`LICENSE`](../LICENSE) — proprietary license.
- [`CHANGELOG.md`](../CHANGELOG.md) — release history.
- [`DECISIONS.md`](../DECISIONS.md) — chronological decision index.
