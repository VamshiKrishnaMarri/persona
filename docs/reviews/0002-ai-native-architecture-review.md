# 0002 — Architecture Evolution Review: AI-Native, Intent-Driven Persona

Status: **Design review — awaiting approval** · Reviewer: Founding Engineer · Date: 2026-07-15
Scope: whether Persona should evolve toward an AI-native, intent-driven
architecture, and whether/when to adopt **OpenRouter**, **LangGraph**, and
**LangSmith**. **No code, dependencies, or modules were changed to produce this.**

> Companion decision: [ADR 0010 (Proposed)](../adr/0010-ai-native-intent-orchestration.md).
> Nothing here is implemented until that ADR is Accepted.

---

## Executive summary & final recommendation

**The intent-driven, orchestrator-composes direction is already the designed
architecture** — the hybrid `POST /agent` and REST model (ADR
[0003](../adr/0003-hybrid-intent-api.md)); Persona Core as an orchestration engine
that owns no data and depends only on interfaces
([0003-architecture](../0003-architecture.md)); and the provider-agnostic
`IAiGateway` capability boundary ([0007](../0007-ai.md)) were built for exactly
this. So this is an **evolution, not a rewrite**, and it requires **no changes to
completed work**.

Recommendation, in one line each:

- **Adopt the direction.** Keep it **hybrid** (CRUD + Intent), never API-less.
- **Model access — Gemini-first**, via a swappable adapter _behind_ `IAiGateway` (Sprint 3). **Vertex AI** and **OpenRouter** are evaluation candidates (see §2.1); the codebase stays provider-agnostic. Highest leverage, lowest risk.
- **LangGraph — adopt later**, _behind_ Persona Core, only when intent complexity genuinely needs a stateful graph (post-MVP). Resolve the TypeScript-vs-Python question first (spike + ADR).
- **LangSmith — adopt with/after LangGraph**, gated on a privacy decision (self-host or scrub). Until then the gateway's own metrics + Sentry/PostHog suffice.
- **Do not start any of this now.** The immediate roadmap is unchanged: finish the DB milestone, then Slice 3 (Wardrobe). This review sets direction; execution is scheduled.

---

## 1. Does this align with the existing implementation? (Yes — strongly)

The proposal maps 1:1 onto decisions already made:

| Proposed concept                                             | Already exists as                                                                                                                                                         |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend talks in **intents**                                | `POST /agent { intent, payload }` → render-ready blocks (ADR 0003)                                                                                                        |
| Orchestration layer decides modules/models/tools/composition | **Persona Core** = orchestration engine; owns no table; depends only on module service ports + `IAiGateway` ([0006](../0006-backend.md), [0003](../0003-architecture.md)) |
| Choose which AI model                                        | **AI Gateway** resolves a _capability_ → provider, config-selected, with fallback ([0007](../0007-ai.md))                                                                 |
| `prepare_my_day`, `analyze_my_style`, …                      | New **intent names on the same endpoint** — ADR 0003 explicitly anticipates this                                                                                          |
| AI-native personal OS                                        | The "person model, not a wardrobe app" thesis ([0001](../0001-foundation.md))                                                                                             |

**Conclusion:** the foundation was deliberately shaped so this evolution is
additive. The open question is not _whether_ but _how and when_ to enrich the
"how" (model access, orchestration engine, LLM observability) — which is what the
three technologies address.

---

## 2. Technology evaluation

> **Provider-direction update (alignment 2026-07-15):** the strategy is
> **Gemini-first** — Gemini 2.5 Flash (default), Gemini 2.5 Pro (deep reasoning),
> plus an embedding model — with **Vertex AI** and **OpenRouter** as **evaluation
> candidates**, not a committed choice. The §2.1 OpenRouter analysis below is one
> candidate for _model access_; whatever is chosen enters as a swappable adapter
> behind `IAiGateway`. Authoritative record: [ADR 0010](../adr/0010-ai-native-intent-orchestration.md).

### 2.1 OpenRouter — a unified, multi-provider model API

**What it is:** an OpenAI-compatible endpoint that routes to many providers
(OpenAI, Anthropic, Google, Meta, …) behind one key, with built-in fallback and
cost accounting.

**Fit:** it is a **provider**, not a gateway. It belongs **behind `IAiGateway`**
as an adapter (a new `openrouter` entry in `AI_PROVIDERS`). Callers still depend
only on the capability interface; "never lock to one provider" ([0007](../0007-ai.md))
is preserved — OpenRouter is itself just one interchangeable adapter.

**Benefits:** one integration unlocks many models; removes the need to hand-write
N provider adapters; built-in fallback/cost complements the gateway; trivial to
add (OpenAI-compatible → a thin fetch/SDK adapter).

**Risks:** an external hop (latency + cost markup); **personal data transits a
third party** (privacy — §7); a hosted dependency. All manageable and gated.

**When: Sprint 3** (Media + AI Gateway — the first time a real capability is
wired). It is the natural first/primary text+vision adapter.

### 2.2 LangGraph — stateful, graph-based agent orchestration

**What it is:** a framework for multi-step, branching, cyclic, tool-using agent
workflows with explicit state.

**Fit:** this is **Persona Core's internal Reasoning Pipeline**, not a new layer.
If adopted, LangGraph implements the _pipeline inside_ Persona Core, **behind the
Persona Core interface** — business-module ports and `IAiGateway` are unchanged.
Persona Core stays the orchestrator; LangGraph is an implementation detail.

**Caveats (significant):**

1. **Language.** LangGraph is Python-first; **LangGraph.js** (TypeScript) is
   younger and its API still moves. The alternatives are (a) LangGraph.js in the
   Nest process, or (b) a **separate Python orchestration service** (polyglot: a
   new runtime, deployment, and cross-service contract). Both are real decisions;
   (b) fractures the clean single-stack. **This must be its own spike + ADR.**
2. **Overkill for the MVP.** `prepare_my_day` is a linear pipeline (build context
   → request capability → rank → compose). A graph engine earns its keep only
   when intents become genuinely multi-step/branching/tool-cyclic
   (`pack_for_trip`, `prepare_for_meeting`).
3. **Ecosystem gravity.** LangChain conventions can leak and fight clean
   architecture; must stay quarantined behind the Persona Core boundary and the
   fake-able gateway.

**When: post-MVP**, after the first hand-rolled orchestration (Sprint 7) proves
the pattern and ≥2–3 complex intents exist. Not before.

### 2.3 LangSmith — LLM tracing, evaluation, and observability

**What it is:** tracing/eval/monitoring for LLM apps; strongest paired with
LangChain/LangGraph.

**Fit:** overlaps with what Persona already designed — the **AI Gateway is the
single observability choke point** (cost/latency/reliability per
provider/capability/intent → PostHog/Sentry, [0007](../0007-ai.md)) plus
[0015](../0015-observability.md). LangSmith adds _prompt-level_ traces and
**evals** (regression-testing prompts/outputs), which the gateway metrics do not.

**Caveats:** **privacy is the blocker** — traces contain prompts/outputs, i.e.
personal data (wardrobe, calendar, context) to a third party, conflicting with
[0010](../0010-security.md). Requires **self-hosting or aggressive scrubbing** and
a DPA. Its value is muted without LangGraph/LangChain.

**When: with/after LangGraph**, and only after the privacy decision. Until then,
gateway metrics + Sentry/PostHog are sufficient.

---

## 3. Responsibility model

Clean three-way split — the same boundaries already documented, made explicit for
the AI-native surface:

| Layer                                                                                                     | Owns                                                                                                                                                       | Decides                                                                                                   | Must NOT                                                                                                  |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| **Persona Orchestrator** (Persona Core)                                                                   | Intent contracts; the pipeline. Sub-parts: **Intent Router**, **Context Builder**, **Reasoning Pipeline** (later LangGraph-backed), **Response Composer**. | _Which_ modules to call, _which_ capability to request, _which_ tools to invoke, _how_ to compose blocks. | Own any table; embed a vendor SDK; contain business rules that belong to a module.                        |
| **AI Gateway**                                                                                            | Model access. Capability→provider resolution, fallback, retries, rate-limit, cost/latency, streaming. **OpenRouter lives here (adapter).**                 | _Which model/provider_ serves a capability.                                                               | Know about intents or modules; hold business or orchestration logic.                                      |
| **Business Modules** (Users, Wardrobe, Media, Context, Memory, Recommendations, Notifications, Analytics) | Domain data + logic via repository ports; expose in-process service ports.                                                                                 | Nothing about AI or intents.                                                                              | Call AI directly; orchestrate; know intents. They are the _capabilities/tools_ the orchestrator composes. |

Mnemonic: **Orchestrator = conductor** (what/when/compose) · **AI Gateway =
intelligence access** (which model) · **Modules = domain truth** (data/logic).

---

## 4. API surface — hybrid, not API-less

### 6. Which APIs remain traditional CRUD (REST)?

Deterministic resource operations with no reasoning: **auth** (register/login/
refresh/logout), **users/profile/settings/consent**, **media** (signed upload/
download), **notifications** (read-state), **wardrobe item CRUD** (manual edits),
and listing/reading owned resources. Cheaper, cacheable, debuggable, testable — no
LLM in the path.

### 7. Which APIs evolve into intent-based (`POST /agent`)?

Reasoning/composition flows where the orchestrator plans: **`prepare_my_day`,
`analyze_my_style`, `pack_for_trip`, `prepare_for_meeting`, `suggest_date_outfit`**,
and future reasoning surfaces. Each is a **new intent name on the same endpoint**
(ADR 0003) — never a new bespoke endpoint.

### 10. Hybrid vs. API-less? → **Hybrid. Do not go API-less.**

Routing every operation through the LLM/intent layer would be slower, costlier,
less reliable, un-cacheable, and harder to test — for zero benefit on
deterministic CRUD. The AI-native vision is served by an **expanding intent
surface for reasoning + stable REST for plumbing.** This reaffirms ADR 0003.

---

## 5. Updated architecture diagram (target state)

```mermaid
flowchart TD
  subgraph Client["Mobile (Expo / RN) — thin client"]
    ui["Renders intent 'blocks'; simple REST for CRUD"]
  end

  subgraph API["apps/api (NestJS)"]
    agent["POST /api/v1/agent<br/>intents: prepare_my_day, analyze_my_style,<br/>pack_for_trip, prepare_for_meeting, …"]
    rest["REST CRUD<br/>/auth /users /media /notifications /wardrobe"]

    subgraph core["Persona Orchestrator (Persona Core) — owns no data"]
      router["Intent Router"]
      ctxb["Context Builder"]
      pipe["Reasoning Pipeline<br/>(hand-rolled → LangGraph, future)"]
      comp["Response Composer → blocks"]
    end

    subgraph mods["Business Modules (service ports)"]
      users["Users"]; wardrobe["Wardrobe"]; media["Media"]
      context["Context"]; memory["Memory"]; recs["Recommendations"]
    end

    gw["AI Gateway (IAiGateway)<br/>capability→provider, fallback, cost/latency"]
  end

  subgraph providers["Model providers (config-selected, behind the gateway)"]
    openrouter["OpenRouter adapter → many models (future, primary)"]
    direct["gemini / claude / openai / local (direct adapters)"]
  end

  subgraph obs["Observability"]
    gwmetrics["Gateway metrics → PostHog / Sentry (0007/0015)"]
    langsmith["LangSmith: prompt/graph traces + evals<br/>(future, privacy-gated)"]
  end

  ui -->|intent| agent --> router --> ctxb --> pipe --> comp --> agent
  ui -->|CRUD| rest --> mods
  pipe --> mods
  pipe --> gw
  gw --> openrouter & direct
  gw -.-> gwmetrics
  pipe -.-> langsmith
  mods --> db[("PostgreSQL / Prisma")]
  media --> r2[("Cloudflare R2")]
```

Everything left of `gw` is vendor-agnostic and fake-able; OpenRouter/LangGraph/
LangSmith are all **interchangeable implementations behind existing seams**.

---

## 6. Adoption timeline

| Tech           | Introduce at                                                                        | Placement                                                      | Precondition                                                                 |
| -------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **OpenRouter** | **Sprint 3** (Media + AI Gateway)                                                   | Adapter behind `IAiGateway`                                    | Privacy/data-policy check on OpenRouter (no-logging option); provider config |
| **LangGraph**  | **Post-MVP** (after Sprint 7 proves orchestration; when ≥2–3 complex intents exist) | Inside Persona Core (Reasoning Pipeline), behind its interface | Spike + ADR: LangGraph.js vs. Python service; genuine multi-step need        |
| **LangSmith**  | **With/after LangGraph**                                                            | Traces the pipeline; evals                                     | Privacy decision: self-host or scrub (DPA)                                   |

---

## 7. Risks

| #   | Risk                                                                                                                                                             | Severity | Mitigation                                                                                                                                                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | **Privacy** — OpenRouter/LangSmith route personal data (prompts include wardrobe/calendar/context) to third parties; conflicts with [0010](../0010-security.md). | **High** | PII-minimized prompts; OpenRouter no-logging + DPA; self-host or scrub LangSmith; consent ledger covers AI processing. **Go/no-go gate.**                     |
| R2  | **LangGraph TS immaturity / polyglot split** — LangGraph.js young; or a Python service adds a runtime + ops burden.                                              |   High   | Spike first; prefer staying single-stack; keep behind Persona Core so it's swappable; don't adopt for the MVP.                                                |
| R3  | **Ecosystem gravity / lock-in** — LangChain conventions leak into clean architecture.                                                                            |  Medium  | Quarantine behind the Persona Core interface; no LangChain types in modules/DTOs; keep the fake gateway.                                                      |
| R4  | **Cost & latency** — OpenRouter markup + hop; multi-step graphs multiply model calls.                                                                            |  Medium  | Performance budgets ([0019](../0019-performance-budget.md)); recommendation/response caching ([0018](../0018-caching-strategy.md)); single-flight on intents. |
| R5  | **Premature complexity** — adopting LangGraph before the product needs it.                                                                                       |  Medium  | Hand-roll the first orchestration; adopt LangGraph only when complexity is real.                                                                              |
| R6  | **Observability fragmentation** — LangSmith vs. gateway metrics vs. Sentry/PostHog.                                                                              | Low–Med  | Gateway stays the choke point; LangSmith scoped to prompt/graph traces + evals only.                                                                          |
| R7  | **Testability/non-determinism** — AI flows are hard to test deterministically.                                                                                   |  Medium  | Extend the fake-gateway pattern; contract tests on blocks; evals (LangSmith) as regression guard later.                                                       |

---

## 8. Trade-offs

- **Buy vs. build model routing:** OpenRouter (buy) = fast, many models, a hosted
  dependency + markup + privacy hop. Direct adapters (build) = control + no hop,
  but N integrations. → **Buy via OpenRouter behind the gateway; keep the direct
  adapter seam** so we can bypass OpenRouter for sensitive/local paths.
- **Framework vs. hand-rolled orchestration:** LangGraph = powerful state/graph
  primitives + ecosystem, at the cost of a heavy (possibly polyglot) dependency
  and lock-in. Hand-rolled = full control + testable + single-stack, at the cost
  of building state/branching yourself. → **Hand-roll until complexity forces
  LangGraph.**
- **Specialized LLM observability vs. existing stack:** LangSmith = best-in-class
  prompt tracing + evals, at a privacy cost. Gateway+Sentry+PostHog = already
  designed, privacy-controlled, but no prompt-level evals. → **Defer LangSmith
  until evals are needed and privacy is solved.**
- **Intent breadth vs. simplicity:** more intents = a more "AI-native" surface but
  more orchestration surface to test/secure. → **Grow intents demand-driven; keep
  CRUD for plumbing.**

---

## 9. Migration strategy (preserves all completed work)

**Strangler/additive — nothing is rewritten.** Each technology enters behind an
existing seam:

1. **AI Gateway:** add an `openrouter` adapter implementing `IAiGateway`. Additive
   enum value + adapter; **no caller changes**. (Sprint 3.)
2. **Persona Core:** implement `prepare_my_day` with a **hand-rolled** pipeline
   first (Sprint 7). Later, replace the pipeline internals with a LangGraph-backed
   implementation **behind the same Persona Core interface** — modules, gateway,
   and API contract untouched.
3. **Intents:** additive — each new intent is a new name on `POST /agent`; the
   envelope and all REST endpoints are unchanged (ADR 0003).
4. **Observability:** LangSmith attaches at the pipeline/gateway boundary; the
   existing gateway metrics + Sentry/PostHog remain the operational baseline.
5. **Safety:** gate new AI paths behind feature flags ([0016](../0016-feature-flags.md));
   contract-test blocks; keep the fake gateway for deterministic tests.

**Untouched by all of the above:** Repository Ports + Adapters, Clean
Architecture, module boundaries, Auth, Media, PostgreSQL/Prisma, the ADR process,
React Native, NestJS. The abstractions absorb the change — which was their purpose.

---

## 10. Recommendation & approval checklist

**Approve the AI-native, intent-driven direction as the realization of the
existing architecture, adopting the three technologies phased and behind seams.**

- [ ] Accept the **direction** (intent-driven orchestration; **hybrid** CRUD+Intent; not API-less).
- [ ] Accept **Gemini-first model access** via a swappable `IAiGateway` adapter at **Sprint 3** (**Vertex AI** / **OpenRouter** as evaluation candidates), subject to a data-policy/privacy check.
- [ ] Accept **LangGraph deferred to post-MVP**, behind Persona Core, contingent on a **TS-vs-Python spike + ADR**.
- [ ] Accept **LangSmith deferred to accompany LangGraph**, contingent on a **privacy decision** (self-host/scrub).
- [ ] Confirm the **immediate roadmap is unchanged** (finish DB milestone → Slice 3 Wardrobe first).
- [ ] Approve promoting [ADR 0010](../adr/0010-ai-native-intent-orchestration.md) from **Proposed → Accepted** and indexing these docs.

On approval, I'll wire the two docs into the indexes (`docs/README`, `DECISIONS.md`)
and each technology enters only at its scheduled milestone via its own follow-up
ADR/spike. No implementation until then.
