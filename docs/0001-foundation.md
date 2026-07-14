# 0001 — Foundation

Status: Living document · Milestone: M0 (Engineering Foundation)

This is the first document any engineer should read. It defines what Persona is,
why it exists, the surfaces it will eventually cover, and the engineering
principles that every decision in this repository is measured against.

## What Persona is

Persona is an **AI-powered Lifestyle Companion** — a mobile app backed by an
orchestration API that helps a person move through their day with confidence.

Persona is **not** a wardrobe app. A wardrobe is one input among many. Framing
Persona as "a closet organizer" or "an outfit picker" is a category error that
will produce the wrong architecture, the wrong data model, and the wrong
product. The wardrobe is the first surface we build because it is the sharpest
wedge into a daily habit, not because it is the boundary of the product.

Persona models a person — their identity, context, and preferences — and reasons
over that model to give small, timely, high-confidence guidance. The wardrobe
and the MVP question "What should I wear today?" (see [0002](./0002-product.md))
are the first concrete expression of a much larger system.

## Mission

> **Help people prepare for their day with confidence.**

Every feature is judged against this sentence. If a feature does not make a
person more prepared or more confident about their day, it is out of scope, no
matter how technically interesting it is.

## Long-term vision surfaces

Persona is designed to grow across the following surfaces. None are MVP scope
(see [0002](./0002-product.md)); they exist here so that today's architecture
does not foreclose tomorrow's product. Each surface is a lens on the same person
model, not a separate app.

| Surface           | What Persona understands / does                                                                                                                      |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Identity**      | Who the person is: age band, body profile, roles (work, parent, athlete), self-image, the version of themselves they want to project.                |
| **Wardrobe**      | The garments a person owns, detected from photos: type, color, material, formality, season, condition, and how often they are worn.                  |
| **Style**         | The person's "Style DNA": preferred silhouettes, palettes, formality range, brands, and aesthetics they gravitate toward or reject.                  |
| **Preferences**   | Explicit and learned likes/dislikes: fabrics they avoid, colors they never wear, fit preferences, comfort constraints.                               |
| **Weather**       | Current and forecast conditions for the day, resolved to the person's location and schedule.                                                         |
| **Calendar**      | The shape of the day: meetings, events, dress codes, travel, and transitions between contexts.                                                       |
| **Habits**        | Recurring patterns: gym on Tuesdays, client meetings on Thursdays, the commute, the routine that structures a week.                                  |
| **Memories**      | What happened and how it felt: "you wore this to the last offsite", "you rated this outfit 5 stars", accumulated context that makes advice personal. |
| **Relationships** | The social graph that shapes decisions: partner, colleagues, the people a person is dressing to meet.                                                |
| **Lifestyle**     | The synthesis: the whole rhythm of a person's life that Persona learns and supports over time.                                                       |

These surfaces map directly onto the long-term data model in
[0004](./0004-database.md) and the module boundaries in
[0006](./0006-backend.md). We build them incrementally (see the roadmap in
[0011](./0011-roadmap.md)), but we design as if they all exist.

## Guiding engineering principles

These fifteen principles are the constitution of the codebase. They are not
aspirations; they are review criteria. A pull request that violates one of them
is incomplete regardless of whether it "works". When two principles appear to
conflict, prefer the one that keeps the system understandable and replaceable.

### 1. Architecture before implementation

We decide the shape of a thing before we build it. Interfaces, boundaries, and
data flow are designed and written down first. Code is the expression of a
design, not the place where the design is discovered. In practice: a
non-trivial change starts with a doc, an RFC, or at minimum an interface — not
with a controller.

### 2. Documentation before code

A module, package, or public surface is documented before or alongside the code
that implements it. The `docs/` set is the source of truth; code must match it.
In practice: if you change behavior, you change the doc in the same pull
request. Undocumented behavior is a defect.

### 3. Every module independently understandable

A senior engineer should be able to open any single module and understand what
it does, what it depends on, and where its edges are — without reading the whole
system. In practice: modules have a stated responsibility (see
[0006](./0006-backend.md)), do not reach across boundaries, and read top-to-
bottom.

### 4. Every dependency justified

Adding a dependency (a package, a library, an SDK) is a decision with a cost:
supply chain, bundle size, maintenance, coupling. Each one must be justified,
and significant ones are recorded as an ADR (see [0013](./0013-rfcs.md)). In
practice: the locked stack is the default; anything beyond it needs a reason on
the record.

### 5. Every public API documented

Every exported function, type, class, and endpoint has a doc comment or a spec.
The intent, parameters, return shape, and failure modes are stated. In practice:
`@persona/*` packages ship TSDoc on every export; the HTTP surface is specified
in [0009](./0009-api.md).

### 6. Strict TypeScript

`strict` mode is on everywhere and is never weakened. Type safety is a
correctness tool, not a formality. In practice: no `// @ts-ignore` without a
written reason and a linked issue; no loosening of `tsconfig` compiler options
to make an error disappear.

### 7. Never use `any`

`any` erases the type system and hides bugs. Use `unknown` at boundaries and
narrow it; model the real shape everywhere else. In practice: parsing untyped
input (env, request bodies, provider responses) is done through zod schemas that
produce typed values — see `@persona/config` and `@persona/shared`.

### 8. No duplicated logic

Business rules live in exactly one place. Duplication is how two copies drift
into two behaviors. In practice: shared contracts and primitives live in
`@persona/shared`/`@persona/types`; a rule copied into a component or a
controller is a refactor waiting to happen.

### 9. Feature-first architecture

Code is organized by feature/domain, not by technical layer. A feature owns its
screens, state, and contracts. In practice: `apps/mobile/src/features/*` and
`apps/api/src/modules/*` are the primary units; there is no global `services/`
or `utils/` catch-all.

### 10. Small reviewable commits

Changes are small, atomic, and reviewable in one sitting. History is a
first-class artifact. In practice: Conventional Commits with scoped messages
(see [0012](./0012-development.md)); a commit does one thing and compiles.

### 11. No TODO-driven development

We do not merge `// TODO: implement this later` as a substitute for a decision.
Unbuilt work is tracked as an issue or a documented seam, not as a comment that
rots. In practice: the M0 module seams are empty _by design and by document_
(see [0006](./0006-backend.md)), not littered with TODOs.

### 12. No over-engineering

We build for the requirement in front of us plus the boundaries we already know
we need — not for imagined futures. Abstraction earns its place by removing real
duplication or enabling a known extension. In practice: M0 ships one `User`
model and one intent, with interfaces (not implementations) where the future is
certain (the AI Gateway).

### 13. No magic

Behavior is explicit and traceable. No hidden global state, no implicit
side effects, no "it just works" you cannot follow in the source. In practice:
the `Result` type makes failure explicit; env parsing is explicit; DI tokens are
named symbols, not string guesses.

### 14. Everything testable

Code is structured so it can be tested without heroics: pure functions,
dependency injection, interfaces at the seams. In practice: the AI boundary is
an interface so it can be faked; env parsing takes its source as an argument;
domain logic does not import transport concerns.

### 15. Everything replaceable

No component is load-bearing beyond its interface. Any provider, package, or
module can be swapped without rewriting its callers. In practice: callers depend
on `IAiGateway`, not on a vendor SDK (see [0007](./0007-ai.md)); the transport
layer maps domain errors, so the domain never knows about HTTP.

## How to use this document

- If you are onboarding: read this, then [0002](./0002-product.md) and
  [0003](./0003-architecture.md).
- If you are reviewing a PR: the fifteen principles above are your checklist.
- If you disagree with a principle: that is an RFC (see
  [0013](./0013-rfcs.md)), not a silent exception.
