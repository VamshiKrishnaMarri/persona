# ADR 0011 — Vision pipeline: async, human-verified garment detection

Status: **Proposed** (awaiting approval — see [reviews/0003](../reviews/0003-vision-pipeline-design.md))
Date: 2026-07-16
Deciders: Founding engineering team

## Context

Slice 3 shipped a production-ready wardrobe with **manual** attribute entry. The
next capability (Slice 4) is **garment detection** — turning an uploaded photo
into `WardrobeItem` attributes. [ADR 0004](./0004-vision-as-ai-gateway-capability.md)
(Accepted) already decided _where_ this lives: Vision is the AI Gateway's
`vision` capability, orchestrated by Persona Core, persisted through the Wardrobe
and Media services — **not** a new module. What remained undecided is _how_ the
pipeline works end-to-end: provider abstraction, trigger and execution model,
confidence, human verification, the `aiMetadata` shape, cost/latency budgets,
fallback, and prompt versioning.

Full analysis: [reviews/0003](../reviews/0003-vision-pipeline-design.md). This ADR
records the decisions; it changes **no code** (no adapters, no worker, no schema).

## Decision

**Build garment detection as an asynchronous, human-verified pipeline behind the
existing gateway capability boundary. AI proposes; the person disposes; the
manual wardrobe is never blocked by it.**

1. **Additive over the core, never blocking.** Detection runs **asynchronously**
   as a queued job (BullMQ/Redis, [0014](../0014-event-architecture.md)) off the
   request path. If it is slow, wrong, or down, manual CRUD is unaffected. When the
   queue lands, Redis becomes load-bearing → promote it to a **critical** readiness
   dependency (TECH_DEBT P1-9, [ADR 0009](./0009-readiness-dependency-classification.md)).

2. **Human-in-the-loop is mandatory.** The model writes **only** to
   `WardrobeItem.aiMetadata` (suggestions); a person accepts/edits/rejects, and
   only then are canonical columns written. Detection **never overwrites a
   verified field**. Low-confidence fields are never pre-filled.

3. **Provider abstraction: one additive gateway method.** `IAiGateway` grows a
   structured-vision method (`analyzeImage<T>`: images + prompt + JSON Schema →
   validated JSON + `provider`/`usage`/`latencyMs`). The garment schema and prompt
   live **above** the gateway; only adapters import a vendor SDK and fetch bytes
   from R2 server-side (client bytes still never transit the API,
   [0010](../0010-security.md)). Gemini 2.5 Flash is the default
   ([ADR 0010](./0010-ai-native-intent-orchestration.md)); swap is configuration.

4. **Confidence-gated suggestions.** Per-field confidence with configurable
   thresholds (high ≥0.85 pre-fill · medium 0.50–0.85 confirm · low <0.50 manual).
   Self-reported confidence is a heuristic, tuned against real human-acceptance
   data — never trusted blindly.

5. **Versioned `aiMetadata` envelope (no migration).** The existing JSON column
   holds `{ schemaVersion, status, model{provider,model,promptVersion}, attributes{value,confidence}, review, usage }`.
   Raw per-image output goes to `WardrobeImage.detectionMeta` (Media-owned).
   Indexing/promoting to columns later is a **schema change → RFC**.

6. **Ordered fallback, graceful terminal state.** Gateway provider fallback →
   one structured-repair retry → capped job retries → `status:"failed"` and the
   item remains a normal manual item. No AI failure is a user-facing error.

7. **Prompt/version management at the gateway.** Prompts are versioned artifacts
   (`garment-detect@<n>`) resolved by the gateway; every detection stamps
   `promptVersion` for reproducibility; a prompt change bumps the version and must
   pass a golden-set eval before becoming default.

8. **Consent- and privacy-gated.** Detection requires an active `photos`/`camera`
   consent grant ([ADR 0005](./0005-session-and-consent-entities.md)); any hosted
   intermediary requires a no-training/retention data-policy check
   ([ADR 0010](./0010-ai-native-intent-orchestration.md)); payloads follow
   [RFC 0001](../rfc/0001-data-retention-and-erasure.md).

9. **No implementation now.** Lands Slice 4 behind a feature flag, after this ADR
   is Accepted and the Sprint-3 gateway adapter exists. Reaffirms
   [ADR 0004](./0004-vision-as-ai-gateway-capability.md) and
   [ADR 0010](./0010-ai-native-intent-orchestration.md).

## Consequences

**Easier**

- Reliability and testability: the wardrobe works with or without AI; the worker
  is unit-testable against a fake gateway; the gateway stays the cost/latency
  choke point.
- Provider independence for vision exactly as for text — swap by configuration,
  fallback and observability for free.
- The `aiMetadata` design needs **no migration**; the column already exists.

**Harder / obligations**

- `IAiGateway` must grow the `analyzeImage` shape (additive) when the Sprint-3
  adapter lands — tracked in [0007](../0007-ai.md).
- A job runtime (BullMQ) and its operational surface (retries, dead-letter,
  Redis-as-critical) must be introduced.
- A prompt registry + golden-set eval harness must exist before prompts can change
  safely.
- Privacy/consent gating and a provider data-policy go/no-go are prerequisites to
  sending any user photo.
- Confidence thresholds require a calibration/metrics loop to stay honest.

**Rejected**

- **Synchronous detection on the request path** — couples UX latency to a slow,
  fallible model call and risks blocking; async with optimistic UI is better.
- **A dedicated `Vision` module** — already rejected by
  [ADR 0004](./0004-vision-as-ai-gateway-capability.md); the capability model suffices.
- **Auto-writing detected attributes without human review** — silent, wrong data
  erodes trust in the person model; verification is the whole point.
- **Detecting `brand`/`size`/`condition` from a photo** — unreliable; left to the
  user.

## Follow-ups (each its own work item when Slice 4 is scheduled)

- Sprint-3 gateway adapter (text + vision) + provider data-policy review.
- Prompt registry + garment JSON Schema + eval golden set.
- `DetectGarmentAttributes` worker + service write-back; feature flag.
- Human-verification review UI (mobile).
- Promote Redis to a critical readiness dependency (P1-9) when the queue lands.
- Resolve the review's open questions (trigger, draft items, multi-image synthesis,
  confidence source, vision provider).
