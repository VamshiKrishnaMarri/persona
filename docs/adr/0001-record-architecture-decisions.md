# ADR 0001 — Record architecture decisions

Status: Accepted
Date: 2026-07-11
Deciders: Founding engineering team

## Context

Persona is being built as a funded-startup-quality codebase intended to hold
roughly 20 engineers over time. Significant architectural choices — the monorepo
tooling, the API model, the AI boundary, persistence conventions — will be made
early, by a small group, and will shape the system for years. New engineers
joining later need to understand not just _what_ the structure is, but _why_ it
is that way, without interrupting the people who made the decisions (who may no
longer be here).

We need a durable, low-friction way to capture these decisions at the moment
they are made. Options considered: a wiki (drifts, no history), long-form design
docs only (too heavy for every decision), or nothing (institutional memory lives
in people's heads and leaves when they do).

## Decision

We will use **Architecture Decision Records (ADRs)** in the style described by
Michael Nygard. Each significant, hard-to-reverse decision is captured as a
short, numbered, immutable Markdown file in `docs/adr/`, using the template in
[`0000-template.md`](./0000-template.md): Title, Status, Context, Decision,
Consequences.

ADRs are:

- **Numbered sequentially** and never renumbered.
- **Immutable** once Accepted, except to transition status (e.g. to Superseded,
  linking the successor).
- **Indexed** in the root [`DECISIONS.md`](../../DECISIONS.md), one line each.

Significant decisions typically originate as an RFC (see
[0013](../0013-rfcs.md)); an accepted RFC produces an ADR.

## Consequences

- The reasons behind the architecture outlive the individuals who set them; a
  new engineer can read `docs/adr/` and understand the system's history.
- There is a small, accepted overhead: each significant decision costs a short
  document. This is deliberate — the friction filters trivial decisions out and
  makes significant ones visible.
- Decisions become reviewable and challengeable through a defined process rather
  than changed silently (see the non-negotiable rule in
  [0013](../0013-rfcs.md)).
- This ADR is itself the first record, establishing the practice.
