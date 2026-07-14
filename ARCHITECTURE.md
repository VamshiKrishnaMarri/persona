# Architecture (overview)

This is the one-page map. The authoritative, detailed reference is
[`docs/0003-architecture.md`](docs/0003-architecture.md); this file exists so the
top level of the repo is self-describing.

## Shape

- **Monorepo** (Turborepo + pnpm) with two deployable **apps** and six shared
  **packages**.
- **`apps/mobile`** (Expo/React Native) is a **thin client**: it expresses user
  _intent_ and renders responses. It never combines business logic.
- **`apps/api`** (NestJS) **owns all orchestration**. Feature logic lives in
  independent, bounded modules.

## The Hybrid API

- **Reasoning flows** go through a single intent endpoint: `POST /agent` with
  `{ intent, payload }`. The MVP intent is `prepare_my_day`.
- **CRUD** stays conventional **REST** (`/users`, `/media`, …).
- Behind `/agent`, **Persona Core** — an orchestration engine, _not_ an AI model
  — builds context, selects services, calls the **AI Gateway**, ranks results,
  and generates the explanation. It depends only on interfaces.

```
mobile ──POST /agent {intent}──▶ Persona Core ──▶ Context · Vision · Memory · Recommendation · Media
                                      │
                                      ▼
                                 AI Gateway ──▶ Gemini · Claude · OpenAI · (local)
```

## Provider-agnostic AI

Nothing depends on a concrete AI SDK. Callers use the `IAiGateway` interface
(capabilities: text / vision / structured) defined in `@persona/shared`.
Switching providers is a configuration change. See
[`docs/0007-ai.md`](docs/0007-ai.md).

## Package dependency direction

```
tsconfig   eslint-config        (tooling, leaves)
types  ──▶ shared, config       (types is a zero-dependency leaf)
ui                              (design system, standalone)
apps/* ──▶ packages/*           (apps consume packages; never the reverse)
```

For the full component diagram, data model, and module boundaries, see
[`docs/0003-architecture.md`](docs/0003-architecture.md),
[`docs/0004-database.md`](docs/0004-database.md), and
[`docs/0006-backend.md`](docs/0006-backend.md).
