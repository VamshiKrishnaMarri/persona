# ADR 0004 — Vision is an AI Gateway capability, not a domain module

Status: Accepted
Date: 2026-07-11
Deciders: Founding engineering team

## Context

The M1 architecture review ([reviews/0001](../reviews/0001-m1-architecture-review.md),
finding D1) surfaced a contradiction. Two documents refer to a **"Vision"** unit
that garment detection lives in:

- [0003 — Architecture](../0003-architecture.md) listed **Vision** as one of the
  domain services in the runtime diagram and in Persona Core's "select services"
  step.
- [0006 — Backend](../0006-backend.md) says the Media module must not interpret
  image content — "that is Vision, invoked by Persona Core."

But **Vision is not one of the ten MVP modules** in [0006](../0006-backend.md),
and [0002 — Product](../0002-product.md) lists only "Wardrobe, Persona Core, AI
Gateway" for the Wardrobe-Detection capability. So the codebase had an implied
eleventh boundary with no owner, no table, and no charter. Left unresolved, the
first person to implement detection (Sprint 3–4) would have to invent where it
lives, and would likely couple a module directly to a vendor vision SDK —
violating the "never lock to one provider" principle ([0007](../0007-ai.md)).

Two options were considered:

1. **Add a dedicated `Vision` module** (an 11th module) that owns detection
   orchestration.
2. **Treat vision as a capability of the AI Gateway**, invoked by Persona Core,
   with results persisted through the existing Wardrobe/Media services.

## Decision

**We will treat garment detection as the AI Gateway's `vision` capability,
invoked by Persona Core — not as a separate domain module.**

Concretely:

- The `vision` capability already exists in the provider/capability vocabulary
  (`AI_CAPABILITIES = ['text', 'vision', 'structured']` in `@persona/types`) and
  is served through `IAiGateway` in `@persona/shared`. Detection is a
  `vision`/`structured` request to the gateway; only gateway **adapters** import a
  vendor SDK.
- **Persona Core orchestrates** detection: on `PhotoUploaded`
  ([0014](../0014-event-architecture.md)) it requests the `vision` capability and
  writes the structured result **back through the Wardrobe service**
  (`WardrobeItem`) and the `WardrobeImage.detectionMeta` reference (owned by
  Media). Core owns no table; it depends only on interfaces.
- The **ten-module set is unchanged.** There is no `Vision` module.
- Docs are aligned: [0003](../0003-architecture.md) no longer lists Vision as a
  domain service; [0006](../0006-backend.md) and [0007](../0007-ai.md) reference
  the `vision` capability; the `AI_GATEWAY` token comment now reads "when adapters
  land (Sprint 3)". The canonical statement lives in
  [0021 — Domain Model](../0021-persona-domain-model.md#open-modelling-questions).

## Consequences

**Easier**

- Keeps Persona Core's "owns no data, depends only on interfaces" property intact
  and preserves the ten-module boundary set.
- Provider independence holds for vision exactly as for text: swapping a vision
  provider is a configuration change; ordered fallback and cost/latency
  observability come for free at the gateway choke point ([0007](../0007-ai.md),
  [0015](../0015-observability.md)).
- No new charter, table, or ownership question to maintain.

**Harder / obligations**

- The `IAiGateway` interface must grow a `vision` (and later `structured`) method
  shape when the Sprint 3 adapter lands — an additive interface change, tracked in
  [0007](../0007-ai.md).
- Persona Core carries the detection-orchestration logic; it must remain thin
  (route → gateway → persist via services) and must **not** accrete provider
  specifics.

**Rejected: a dedicated `Vision` module.** More explicit on paper, but it adds an
eleventh boundary, tempts a direct vendor-SDK dependency inside a domain module,
and duplicates responsibilities the AI Gateway already centralises (provider
selection, fallback, cost tracking). The capability model already expresses
"vision" without a new module.

This decision changes no runtime code (no adapters exist yet); it removes an
ambiguity and aligns the documentation before detection is built.
