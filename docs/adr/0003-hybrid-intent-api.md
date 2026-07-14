# ADR 0003 — Hybrid intent API (`POST /agent` + REST)

Status: Accepted
Date: 2026-07-11
Deciders: Founding engineering team

## Context

Persona has two very different kinds of client-server interaction:

1. **Reasoning / orchestration** — "prepare my day". Answering this involves
   building a person's context, calling AI, ranking outfits, and generating an
   explanation. The internal steps are the backend's concern and will change
   often. The client should not know or care how the answer is produced.
2. **CRUD / plumbing** — users, settings, media, notifications. These are
   well-modeled as resources with predictable verbs.

A core principle is that **the frontend never combines business logic** (see
[0001](../0001-foundation.md), [0002](../0002-product.md)). The API shape must
enforce that: reasoning must not leak into the client as a set of REST calls the
client stitches together.

Options considered:

1. **REST-first for everything** — model recommendations, context, ranking as
   resources.
2. **Pure opaque `/agent`** — a single agent endpoint for _all_ interactions,
   including CRUD.
3. **Hybrid** — an intent endpoint for reasoning, REST for CRUD (chosen).

## Decision

We will use a **hybrid API**:

- **Reasoning/orchestration** flows through a single endpoint, `POST /agent`,
  carrying an **intent envelope** `{ intent, payload }`. The response is an
  envelope of **render-ready blocks** the client maps to components. The MVP
  intent is `prepare_my_day`. The envelope is a shared zod contract in
  `@persona/shared` (see [0009](../0009-api.md)).
- **CRUD/plumbing** stays conventional **REST**: `/users`, `/settings`,
  `/media`, `/notifications`.

Global prefix `api`, version `v1`, stable machine-readable error codes.

## Consequences

**Positive**

- Orchestration logic is fully server-side. The client sends an intent and
  renders blocks; it never stitches a recommendation together. The thin-client
  principle is enforced by the API's shape, not by convention.
- Orchestration can evolve (more services, new ranking, provider changes)
  without changing the client contract — the envelope is stable.
- CRUD stays idiomatic and cache-friendly (TanStack Query on the client), with
  no need to invent resource semantics for reasoning flows.
- New reasoning capabilities are added as new `intent` names against the same
  endpoint, keeping the reasoning surface small and uniform.

**Negative / trade-offs**

- Two surfaces to learn and document. We mitigate this with a single source of
  truth ([0009](../0009-api.md)) and shared contracts.
- `POST /agent` is less self-descriptive than REST resources and does not map to
  HTTP caching. This is acceptable: reasoning responses are personal and
  time-bound (a day), so caching them as resources offers little.
- Render-ready blocks couple the response to UI intent. We accept this
  deliberately — it is what keeps business logic off the client; blocks are
  versioned with the intent.

**Rejected alternatives**

- **REST-first for everything:** rejected — modeling reasoning as resources
  (`GET /recommendations/today`) pushes orchestration decisions and composition
  onto the client, violating the thin-client principle, and ossifies the
  internal steps into a public contract.
- **Pure opaque `/agent` for everything:** rejected — forcing CRUD through an
  intent envelope discards the clarity, tooling, and caching of REST for
  operations that are genuinely resource-shaped, and makes simple plumbing
  needlessly abstract (violating "no over-engineering").
