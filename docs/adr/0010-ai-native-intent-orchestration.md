# ADR 0010 — AI-native intent orchestration (OpenRouter, LangGraph, LangSmith)

Status: **Proposed** (awaiting approval — see [reviews/0002](../reviews/0002-ai-native-architecture-review.md))
Date: 2026-07-15
Deciders: Founding engineering team

## Context

Persona's long-term vision is an AI-native personal operating system where the
client speaks in **intents** (`prepare_my_day`, `analyze_my_style`,
`pack_for_trip`, …) and an orchestration layer decides which modules to call,
which model to use, which tools to invoke, and how to compose the response.

This direction is **already the designed architecture**: the hybrid intent API
(ADR [0003](./0003-hybrid-intent-api.md)), Persona Core as an orchestration
engine that owns no data and depends only on interfaces
([0003-architecture](../0003-architecture.md), [0006](../0006-backend.md)), and
the provider-agnostic `IAiGateway` capability boundary ([0007](../0007-ai.md)).
The question is how and when to enrich the _implementation_ — model access
(Gemini-first; **Vertex AI** / **OpenRouter** as evaluation candidates),
orchestration engine (**LangGraph**), and LLM observability (**LangSmith**) —
without disturbing completed work.

Full analysis: [reviews/0002](../reviews/0002-ai-native-architecture-review.md).

## Decision

**We will evolve Persona along the intent-driven direction it was designed for,
keeping a hybrid API (CRUD + Intent, never API-less), and adopt the three
technologies phased and strictly behind existing seams.**

1. **Hybrid API preserved.** REST for deterministic CRUD (auth, users, media,
   notifications, wardrobe items); `POST /agent` intents for reasoning/composition.
   New capabilities are new **intent names**, not new endpoints (reaffirms ADR 0003).

2. **Responsibility split (unchanged, made explicit):** Persona Orchestrator
   decides _what/when/compose_; the **AI Gateway** decides _which model_; **business
   modules** own _domain data/logic_ and are the tools the orchestrator composes.

3. **Provider strategy: Gemini-first, provider-agnostic via the gateway.** The
   current direction is **Gemini 2.5 Flash** as the default model and **Gemini
   2.5 Pro** for deeper reasoning, plus an embedding model for semantic search.
   **Vertex AI** and **OpenRouter** remain **evaluation candidates** for model
   access — not committed choices. Whatever is chosen enters as a **swappable
   adapter behind `IAiGateway`**; callers depend only on capabilities, never on a
   provider ([0007](../0007-ai.md)), so the codebase stays provider-agnostic and
   the direct-adapter seam (gemini / vertex / openrouter / local) is retained for
   sensitive or local paths. The first adapter lands at **Sprint 3** (AI-Gateway
   milestone), subject to a data-policy/privacy check for any hosted intermediary.

4. **LangGraph** is **deferred to post-MVP** and, if adopted, implements Persona
   Core's Reasoning Pipeline **behind the Persona Core interface** — never a new
   top layer and never leaking into modules. Adoption is contingent on a separate
   **spike + ADR** resolving LangGraph.js (single-stack) vs. a Python orchestration
   service, and on ≥2–3 genuinely multi-step intents existing. The MVP orchestration
   is hand-rolled first.

5. **LangSmith** is **deferred to accompany LangGraph**, scoped to prompt/graph
   tracing + evals, and is contingent on a **privacy decision** (self-host or
   scrub) per [0010-security](../0010-security.md). The AI Gateway remains the
   operational observability choke point.

6. **Migration is additive (strangler).** No rewrite: OpenRouter is an added
   adapter; LangGraph swaps pipeline internals behind an interface; intents are
   additive; Repository Ports/Adapters, module boundaries, Auth, Media,
   Prisma/PostgreSQL, and the ADR process are untouched. New AI paths ship behind
   feature flags.

7. **No implementation now.** The immediate roadmap is unchanged (finish the DB
   milestone → Slice 3 Wardrobe). Each technology enters only at its scheduled
   milestone via its own follow-up ADR/spike.

## Consequences

**Easier**

- The vision is reachable without a rewrite — the abstractions already absorb it.
- Model choice, orchestration engine, and LLM observability each become a
  swappable implementation behind a stable seam.
- Hybrid keeps CRUD cheap/cacheable/testable while the intent surface grows.

**Harder / obligations**

- Privacy becomes a gating concern for OpenRouter/LangSmith (personal data to
  third parties) — DPAs, PII minimization, self-host/scrub; a go/no-go per tech.
- LangGraph forces a language/runtime decision (TS vs. Python) that must not
  fracture the single-stack; kept behind Persona Core to stay swappable.
- Three potential observability systems must not fragment — the gateway stays the
  choke point; LangSmith is scoped to prompt/graph concerns.
- Each adoption carries cost/latency budgets ([0019](../0019-performance-budget.md))
  and its own follow-up ADR.

**Rejected**

- **API-less (everything through the intent/LLM layer):** slower, costlier, less
  reliable, un-cacheable, harder to test — for no benefit on deterministic CRUD.
- **OpenRouter/LangGraph as replacements for the gateway/orchestrator:** they are
  implementations _behind_ those seams, not substitutes for the boundaries.
- **Adopting all three now:** premature; violates "no over-engineering" and the
  scheduled roadmap.

## Follow-ups (each its own ADR when scheduled)

- Model-access adapter — Gemini-first (via Vertex AI or OpenRouter) + data-policy
  review (Sprint 3).
- LangGraph.js-vs-Python spike + adoption ADR (post-MVP).
- LangSmith privacy model (self-host vs. scrub) + adoption ADR (with LangGraph).
