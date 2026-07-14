# ADR 0006 — Repository ports with Prisma adapters

Status: Accepted
Date: 2026-07-11
Deciders: Founding engineering team

## Context

[0006 — Backend](../0006-backend.md) currently has modules inject `PrismaService`
directly, and the M1 review noted a repository layer was "acceptable for MVP" to
skip. The Sprint 1 implementation directive raised the bar: it requires **clean
architecture, DDD where appropriate, SOLID, the repository pattern where
appropriate, and services that remain framework-independent whenever possible**,
for a codebase meant to last 5–10 years.

Injecting `PrismaService` into services couples domain logic to a specific ORM
and to the database's row shapes. It makes services harder to unit-test (a test
must stub Prisma's fluent client), and it leaks persistence concerns (Prisma
error codes, `deletedAt` filtering, `select`/`include` shapes) into domain code.
The soft-delete discipline in [0004](../0004-database.md) — "every read path must
exclude `deletedAt IS NOT NULL`" — is also easier to enforce in one place than in
every service.

Options considered:

1. **Direct `PrismaService` in services** (status quo in 0006).
2. **Repository ports + Prisma adapters** — each module defines a repository
   **interface** (a port) in its domain layer; a Prisma-backed **adapter**
   implements it; services depend on the interface via DI.

## Decision

**We will adopt the repository pattern as ports + adapters for every module that
owns persistence.** [0006](../0006-backend.md) is updated to reflect this.

- Each module defines a **repository interface** (e.g. `UserRepository`,
  `SessionRepository`) expressed in **domain terms** — no Prisma types in the
  signature; inputs/outputs are domain entities/types from `@persona/types`.
- A **Prisma adapter** (e.g. `PrismaUserRepository`) implements the interface and
  is the only place that imports `@prisma/client`. It maps Prisma rows ⇄ domain
  entities, applies the **soft-delete filter** by default, and maps Prisma error
  codes to domain errors (`P2025` → `NotFoundError`, `P2002` → `ConflictError`)
  per [0017](../0017-error-handling.md).
- **Services depend on the interface**, bound via a Nest DI token
  (`Symbol`/`InjectionToken`) — consistent with the `AI_GATEWAY` token pattern
  ([0007](../0007-ai.md)). Services stay framework- and ORM-independent and are
  unit-testable with an in-memory fake repository.
- `PrismaService` remains the shared connection/lifecycle wrapper
  ([0006](../0006-backend.md)); adapters depend on it. Repositories are **not** a
  cross-module back door — the "a module never touches another module's tables"
  rule ([0006](../0006-backend.md)) still holds; a repository only ever touches
  its own module's tables.
- **Scope / pragmatism:** a repository exists where a module owns tables. We do
  **not** create a generic `BaseRepository` abstraction until at least two
  repositories share real behaviour (avoid speculative generalisation,
  [0001](../0001-foundation.md) principle 12). The shared soft-delete filter is
  the first candidate for extraction "when the second soft-deletable model lands"
  ([0004](../0004-database.md)).

## Consequences

**Easier**

- Services are pure domain logic, unit-testable with fakes — satisfying "every
  module independently testable" and the SOLID/DDD directive.
- Persistence concerns (soft-delete filter, error mapping, query shapes) are
  centralised per module — one place to get right, one place to change.
- The ORM is replaceable in principle ([0001](../0001-foundation.md) "everything
  replaceable"): swapping Prisma would touch adapters, not services.

**Harder / obligations**

- More files and boilerplate per module (interface + adapter + DI token + fake).
  Accepted deliberately as the cost of testability and decoupling; kept
  proportional by not over-abstracting (no premature base classes).
- A mapping layer (row ⇄ entity) must be maintained; where a domain entity and a
  Prisma model are 1:1, the mapping is trivial but still explicit.
- Contributors must learn the port/adapter convention — documented in
  [0006](../0006-backend.md) and demonstrated by the Auth + Users slice.

**Rejected: direct `PrismaService` in services.** Less code today, but it couples
domain logic to Prisma, complicates unit testing, and scatters the soft-delete
and error-mapping rules across every service — the opposite of the maintainability
goal for a multi-year, multi-engineer codebase.
