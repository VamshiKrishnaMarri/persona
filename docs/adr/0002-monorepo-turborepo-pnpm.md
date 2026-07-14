# ADR 0002 — Monorepo with Turborepo + pnpm

Status: Accepted
Date: 2026-07-11
Deciders: Founding engineering team

## Context

Persona ships a mobile app (Expo/React Native) and a backend (NestJS) that must
share domain types, contracts (the intent envelope, the AI Gateway interface),
design tokens, and configuration. We need these shared pieces to have exactly one
definition, so the client and server never drift.

We must decide (a) whether to use a monorepo or multiple repositories, and
(b) which tooling manages it. Requirements:

- One source of truth for shared types/contracts/tokens.
- Fast, cached, dependency-aware task running (build/lint/typecheck/test) as the
  repo grows toward ~20 engineers.
- Efficient, deterministic dependency management with first-class workspace
  (symlinked internal package) support.
- Low ceremony; standard, well-understood tools.

Options considered:

1. **Multiple repos** with published internal packages.
2. **pnpm workspaces only** (no task orchestrator).
3. **Nx** as the monorepo toolchain.
4. **Turborepo + pnpm workspaces** (chosen).

## Decision

We will use a **single monorepo** managed with **Turborepo** (task orchestration
and caching) on top of **pnpm workspaces** (dependency management and internal
package linking).

The repository is organized into `apps/*` (deployable units: `mobile`, `api`)
and `packages/*` (internal libraries). There are exactly **six packages**, each
with a single-responsibility charter (see [0003](../0003-architecture.md)):

| Package                  | Responsibility                                                   |
| ------------------------ | ---------------------------------------------------------------- |
| `@persona/tsconfig`      | Base TypeScript configs.                                         |
| `@persona/eslint-config` | Shared flat ESLint config.                                       |
| `@persona/types`         | Pure, zero-dependency domain types (leaf).                       |
| `@persona/config`        | Typed env schema (zod) + runtime constants.                      |
| `@persona/shared`        | Runtime contracts: intents, AI Gateway interface, Result/errors. |
| `@persona/ui`            | Design tokens + RN component primitives.                         |

pnpm is pinned to `9.15.9` via `packageManager` and used through corepack.
Turborepo tasks declare `dependsOn: ["^build"]` so packages build before their
consumers (see [0012](../0012-development.md)).

## Consequences

**Positive**

- Shared types/contracts/tokens have one definition; client and server cannot
  drift.
- pnpm's content-addressed store gives fast, disk-efficient, deterministic
  installs, and `workspace:*` links internal packages without publishing.
- Turborepo caches task results and runs them in topological order, keeping CI
  and local builds fast as the graph grows.
- Standard tools with large communities; low onboarding cost.

**Negative / trade-offs**

- A monorepo needs deliberate configuration at the edges — notably Metro must be
  taught to resolve workspace packages and both node_modules trees (see
  [0005](../0005-mobile.md)). This is a one-time cost, already paid.
- Turborepo is orchestration + caching only; it does not scaffold or enforce
  module boundaries. We enforce charters and the dependency DAG in review and via
  ESLint, not via the tool.

**Rejected alternatives**

- **Multiple repos:** rejected — sharing types across repos requires publishing
  and version bumps, which is exactly the drift we want to eliminate, and adds
  cross-repo change friction.
- **pnpm-only (no orchestrator):** rejected — pnpm manages dependencies well but
  offers no task graph or caching; we would hand-roll build ordering and lose
  incremental caching, which does not scale to 20 engineers.
- **Nx:** rejected — powerful, but heavier and more opinionated than we need
  (generators, plugins, its own project graph). Turborepo's smaller surface fits
  our "no over-engineering" principle; we can revisit if orchestration needs
  outgrow it (that would be a new ADR).
