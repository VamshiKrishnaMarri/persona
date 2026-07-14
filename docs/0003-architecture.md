# 0003 — Architecture

Status: Living document · Milestone: M0 (Engineering Foundation)

This document describes the system architecture: the monorepo layout, the apps
and packages, the dependency rules between them, and the runtime shape of a
request. It is the map every other document hangs off.

## Monorepo

Persona is a single repository managed with **Turborepo** (task orchestration +
caching) and **pnpm workspaces** (dependency management + symlinked internal
packages). The rationale and trade-offs are recorded in
[ADR 0002](./adr/0002-monorepo-turborepo-pnpm.md).

```
persona/
├── apps/
│   ├── mobile/        @persona/mobile — Expo / React Native client
│   └── api/           @persona/api    — NestJS orchestration API
├── packages/
│   ├── tsconfig/      @persona/tsconfig      — base TypeScript configs
│   ├── eslint-config/ @persona/eslint-config — shared flat ESLint config
│   ├── types/         @persona/types         — pure domain types (zero deps)
│   ├── config/        @persona/config        — env schema + runtime constants
│   ├── shared/        @persona/shared        — runtime contracts & primitives
│   └── ui/            @persona/ui            — design tokens + RN primitives
├── infra/             docker-compose for local Postgres + Redis
├── docs/              this documentation set (source of truth)
└── (root)             workspace, turbo, lint, commit, and env configuration
```

- **Package scope:** `@persona/*`.
- **Package manager:** pnpm `9.15.9`, pinned via `packageManager` and installed
  through corepack.
- **Node:** `>=20.11.0` (pinned in `.nvmrc`).

### Apps vs packages

- **Apps** are deployable units. They compose packages and own their runtime
  wiring. They are never imported by anything.
- **Packages** are internal libraries. They are versioned `workspace:*`,
  built with `tsup` (except `tsconfig`/`eslint-config`, which are config-only),
  and consumed by apps and by each other under strict dependency rules.

## Package charters

Each package has a single responsibility. These charters are enforced in review;
a change that broadens a package's remit needs a reason on the record.

| Package                  | Single responsibility                                                                                                      | May depend on           |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| `@persona/tsconfig`      | Base TypeScript configurations (`base`, `library`, `nestjs`, `react-native`). No code.                                     | —                       |
| `@persona/eslint-config` | Shared flat ESLint config for the whole workspace. No code.                                                                | —                       |
| `@persona/types`         | **Pure, zero-dependency domain types.** Interfaces, unions, string-literal enums. No runtime code, no third-party imports. | — (leaf)                |
| `@persona/config`        | Typed environment schema (zod) and runtime constants. Validates env; fails fast.                                           | `@persona/types`, `zod` |
| `@persona/shared`        | **Runtime code shared across apps:** zod intent contracts, the AI Gateway _interface_, the `Result`/error primitives.      | `@persona/types`, `zod` |
| `@persona/ui`            | Design tokens (single source of truth) and React Native component primitives.                                              | React Native (peer)     |

Key distinctions:

- `types` is **types only**. If it needs a runtime import, it is the wrong
  package.
- `config` is where the environment becomes typed and trusted. Nothing else
  reads `process.env` directly.
- `shared` holds runtime contracts and primitives but **no provider
  implementations and no transport code**. The AI Gateway lives here as an
  _interface only_ (see [0007](./0007-ai.md)).
- `ui` is standalone — it does not depend on the other packages, only on React
  Native. Tokens flow _out_ of `ui`; nothing flows in.

## Dependency DAG

Dependencies form a strict directed acyclic graph. Cycles are forbidden.

```mermaid
graph TD
    types["@persona/types<br/>(leaf, pure types)"]
    config["@persona/config"]
    shared["@persona/shared"]
    ui["@persona/ui<br/>(standalone)"]

    api["apps/api"]
    mobile["apps/mobile"]

    config --> types
    shared --> types

    api --> config
    api --> shared
    api --> types

    mobile --> shared
    mobile --> types
    mobile --> ui
```

Rules:

1. `@persona/types` is a **leaf** — it depends on nothing internal.
2. `@persona/config` and `@persona/shared` depend on `@persona/types` only.
3. `@persona/ui` is **standalone** (no internal deps).
4. **Apps depend on packages, never the reverse.** No package imports from
   `apps/*`.
5. Packages never import each other except along the arrows above; no cycles.

Turborepo builds in topological order (`build` depends on `^build`), so a
package is always built before its consumers (see [0012](./0012-development.md)).

## The hybrid API model

Persona uses a **hybrid API** (full detail in [0009](./0009-api.md), decision in
[ADR 0003](./adr/0003-hybrid-intent-api.md)):

- **Reasoning / orchestration** flows through a single intent endpoint,
  `POST /agent`, carrying an intent envelope `{ intent, payload }`. The MVP
  intent is `prepare_my_day`. The response is a set of render-ready blocks.
- **CRUD / plumbing** stays conventional REST: `/users`, `/settings`, `/media`,
  `/notifications`.

The frontend never combines business logic. It expresses intent and renders the
result. The decision of _how_ to prepare someone's day lives entirely in the
backend orchestrator.

## Runtime component view

```mermaid
flowchart TB
    subgraph Client
        mobile["Mobile app<br/>(Expo / RN)"]
    end

    subgraph API["apps/api (NestJS)"]
        agent["POST /agent<br/>(intent envelope)"]
        rest["REST<br/>/users /media /settings /notifications"]

        subgraph core["Persona Core (orchestration engine)"]
            orch["Orchestrator<br/>(builds context, selects services,<br/>ranks, explains)"]
        end

        subgraph services["Domain services"]
            ctx["Context"]
            wardrobe["Wardrobe"]
            mem["Memory"]
            rec["Recommendations"]
            media["Media"]
        end

        gw["AI Gateway (IAiGateway)<br/>interface in @persona/shared"]
    end

    subgraph providers["AI providers (config-selected)"]
        gemini["Gemini"]
        claude["Claude"]
        openai["OpenAI"]
        local["local (future)"]
    end

    db[("PostgreSQL<br/>(Prisma)")]
    r2[("Cloudflare R2<br/>(images)")]

    mobile -->|prepare_my_day| agent
    mobile -->|CRUD| rest
    agent --> orch
    orch --> ctx & wardrobe & mem & rec & media
    orch --> gw
    gw --> gemini & claude & openai & local
    services --> db
    media --> r2
```

### Persona Core is an orchestration engine, not an AI model

This is the most important architectural idea in the system and the most common
thing to get wrong.

**Persona Core does not contain an AI model.** It is the orchestration engine
that answers an intent by:

1. **Building context** — gathering the person model (identity, wardrobe, style,
   preferences) and situational context (weather, calendar, habits).
2. **Selecting services** — deciding which domain services (Context, Wardrobe,
   Memory, Recommendations, Media) are needed for this intent. Garment detection
   is **not** a domain service — it is the AI Gateway's `vision` capability,
   invoked by Persona Core (see
   [ADR 0004](./adr/0004-vision-as-ai-gateway-capability.md)).
3. **Calling the AI Gateway** — asking for a capability (text / vision /
   structured), never a specific provider.
4. **Ranking & explaining** — turning raw model output into a ranked
   recommendation with an honest rationale.
5. **Assembling the response** — returning render-ready blocks to the client.

Because Persona Core **depends only on interfaces** — the `IAiGateway`
interface, the domain service interfaces — it is fully testable with fakes and
completely decoupled from any vendor SDK. The intelligence is at the boundary
(the providers); Core is the conductor, not the instrument. This satisfies the
"everything replaceable" and "everything testable" principles in
[0001](./0001-foundation.md).

## Infrastructure and deployment (target)

Local development runs Postgres and Redis via `infra/docker-compose.yml`; the
apps run on the host through `pnpm dev` (see [0012](./0012-development.md)).

The locked production targets are:

| Concern                 | Technology               |
| ----------------------- | ------------------------ |
| API hosting             | Railway                  |
| Postgres (managed)      | Neon                     |
| Redis / queues          | managed Redis + BullMQ   |
| Object storage (images) | Cloudflare R2            |
| Product analytics       | PostHog                  |
| Error monitoring        | Sentry                   |
| Push notifications      | Firebase Cloud Messaging |
| CI/CD                   | GitHub Actions           |

Deployment wiring lands over the roadmap ([0011](./0011-roadmap.md)); M0 defines
the seams and local infra only.
