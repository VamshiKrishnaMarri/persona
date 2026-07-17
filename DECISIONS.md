# Decision Log

A chronological index of significant, hard-to-reverse decisions. Each entry
links to a full Architecture Decision Record in [`docs/adr/`](docs/adr/). The
process for proposing and recording decisions is in
[`docs/0013-rfcs.md`](docs/0013-rfcs.md).

> Architecture, dependencies, and principles are **never** changed silently.
> A change here is always backed by an ADR (or a superseding one).

| ADR                                                           | Decision                                                             | Status   |
| ------------------------------------------------------------- | -------------------------------------------------------------------- | -------- |
| [0001](docs/adr/0001-record-architecture-decisions.md)        | Use Architecture Decision Records                                    | Accepted |
| [0002](docs/adr/0002-monorepo-turborepo-pnpm.md)              | Monorepo on Turborepo + pnpm with a six-package structure            | Accepted |
| [0003](docs/adr/0003-hybrid-intent-api.md)                    | Hybrid API: `POST /agent` for reasoning, REST for CRUD               | Accepted |
| [0004](docs/adr/0004-vision-as-ai-gateway-capability.md)      | Vision is an AI Gateway capability, not a domain module              | Accepted |
| [0005](docs/adr/0005-session-and-consent-entities.md)         | Add `Session` and `Consent` entities to the data model               | Accepted |
| [0006](docs/adr/0006-repository-ports-and-prisma-adapters.md) | Repository ports with Prisma adapters                                | Accepted |
| [0007](docs/adr/0007-sprint2-dependency-baseline.md)          | Sprint 2 dependency baseline; DTOs validated with class-validator    | Accepted |
| [0008](docs/adr/0008-wardrobe-image-media-owned.md)           | `WardrobeImage` is Media-owned and user-scoped; item link deferred   | Accepted |
| [0009](docs/adr/0009-readiness-dependency-classification.md)  | Readiness classifies dependencies as critical vs optional (degraded) | Accepted |
| [0010](docs/adr/0010-ai-native-intent-orchestration.md)       | AI-native intent orchestration (OpenRouter, LangGraph, LangSmith)    | Proposed |
| [0011](docs/adr/0011-vision-pipeline.md)                      | Vision pipeline: async, human-verified garment detection             | Accepted |

New ADRs are added in sequence; use [`docs/adr/0000-template.md`](docs/adr/0000-template.md).
