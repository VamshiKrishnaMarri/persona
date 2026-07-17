# ADR 0011 — Vision pipeline: async, human-verified garment detection

Status: **Accepted** — 2026-07-17 (approved with refinements; implemented in Slice 4 behind `VISION_ENABLED` — see [reviews/0003](../reviews/0003-vision-pipeline-design.md))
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

**Revised 2026-07-16.** The design was approved with four refinements, folded in
below: (1) an **image-quality gate** before any AI inference; (2) conceptual
separation of garment **detection** from attribute **extraction**; (3) a Persona
**normalization & validation** layer between AI output and persistence; and
(4) keeping **provider selection open** until a vision benchmark completes. The
ADR returns to **Proposed** pending re-approval — no production code until then.

## Decision

**Build garment detection as an asynchronous, human-verified, _staged_ pipeline
behind the existing gateway capability boundary. AI proposes; Persona normalizes
and validates; the person disposes; the manual wardrobe is never blocked by it.**

1. **Additive over the core, never blocking.** Detection runs **asynchronously**
   as a queued job (BullMQ/Redis, [0014](../0014-event-architecture.md)) off the
   request path. If it is slow, wrong, or down, manual CRUD is unaffected. When the
   queue lands, Redis becomes load-bearing → promote it to a **critical** readiness
   dependency (TECH_DEBT P1-9, [ADR 0009](./0009-readiness-dependency-classification.md)).

2. **A staged pipeline, not one opaque call.** Five explicit, independently
   testable/replaceable stages:
   `image-quality gate → garment detection → attribute extraction → Persona normalization & validation → human-verified persistence.`
   The first implementation _may_ back detection + extraction with a single
   provider call, but each stage is a **separate contract** so any one can be
   swapped, re-provided, or re-ordered later without disturbing the others.

3. **Image-quality gate before any inference (refinement 1).** A cheap,
   server-side check runs **before** an AI call: decodability, minimum
   resolution/dimensions, size bounds, aspect sanity, and a basic blur/exposure
   heuristic. On failure **no model is called** — `aiMetadata.status = "rejected_quality"`
   with a reason, and the user is asked to retake. Prevents garbage-in and wasted
   spend.

4. **Detection separated from extraction (refinement 2).** _Detection_ answers
   "is there a garment, and where?" (presence + region/crop, possibly several);
   _extraction_ turns the (cropped) garment into structured attributes. Cropping
   before extraction improves accuracy, cuts image-token cost, and aids privacy
   (less incidental face/background). The two are **distinct conceptual contracts**
   even when one provider serves both initially.

5. **Human-in-the-loop is mandatory.** The pipeline writes **only** to
   `WardrobeItem.aiMetadata` (suggestions); a person accepts/edits/rejects, and
   only then are canonical columns written. Detection **never overwrites a
   verified field**. Low-confidence fields are never pre-filled.

6. **Provider abstraction: one additive gateway method.** `IAiGateway` grows a
   structured-vision method (`analyzeImage<T>`: images + prompt + JSON Schema →
   validated JSON + `provider`/`usage`/`latencyMs`). The garment schema and prompt
   live **above** the gateway; only adapters import a vendor SDK and fetch bytes
   from R2 server-side (client bytes still never transit the API,
   [0010](../0010-security.md)).

7. **Provider selection stays OPEN pending a benchmark (refinement 4).** No vision
   provider is committed. Candidates (e.g. Gemini 2.5 Flash/Pro, Claude, a
   GPT-vision model, and any specialised detector) are benchmarked on a golden set
   for **per-attribute accuracy, cost, and latency** before selection; detection
   and extraction may choose **different** providers. Gemini is a leading candidate
   and prototyping default (the [ADR 0010](./0010-ai-native-intent-orchestration.md)
   direction), **not** a locked choice — the gateway keeps it a config change.

8. **Persona normalization & validation layer (refinement 3 — anti-corruption).**
   A domain-owned layer sits between raw AI output and persistence. It
   **normalizes** provider vocabulary to Persona's canonical RFC 0002 enums/shapes
   (synonyms → enum values, casing, hex/percentage coercion, dedupe, array-size
   clamps, unknown → `other` or dropped) and **validates** against the domain
   schema. AI output that fails validation is dropped or flagged — **never
   persisted raw**. This decouples provider vocabulary from the person model and is
   the guardrail that stops AI writing foreign/invalid data.

9. **Confidence-gated suggestions.** Per-field confidence with configurable
   thresholds (high ≥0.85 pre-fill · medium 0.50–0.85 confirm · low <0.50 manual).
   Self-reported confidence is a heuristic, tuned against real human-acceptance
   data — never trusted blindly.

10. **Versioned `aiMetadata` envelope (no migration).** The existing JSON column
    holds `{ schemaVersion, status, model{provider,model,promptVersion}, attributes{value,confidence}, review, usage }`
    — the **normalized** result plus provenance. The structured Detection Report,
    quality verdict, and provenance go to `WardrobeImage.detectionMeta`
    (Media-owned) — **never the raw provider blob**. Indexing/promoting to columns
    later is a **schema change → RFC**.

11. **Ordered fallback, graceful terminal states.** Gateway provider fallback →
    one structured-repair retry → capped job retries → `status:"failed"` (or
    `"rejected_quality"` from stage 1), and the item remains a normal manual item.
    No AI failure is a user-facing error.

12. **Prompt/version management at the gateway.** Prompts are versioned artifacts
    (per stage: `garment-detect@<n>`, `garment-extract@<n>`) resolved by the
    gateway; every run stamps the versions for reproducibility; a change bumps the
    version and must pass a golden-set eval before becoming default.

13. **Consent- and privacy-gated.** Detection requires an active `photos`/`camera`
    consent grant ([ADR 0005](./0005-session-and-consent-entities.md)); any hosted
    intermediary requires a no-training/retention data-policy check
    ([ADR 0010](./0010-ai-native-intent-orchestration.md)); payloads follow
    [RFC 0001](../rfc/0001-data-retention-and-erasure.md).

14. **No implementation now.** Lands Slice 4 behind a feature flag, **after this
    revised ADR is re-approved** and the Sprint-3 gateway adapter exists. Reaffirms
    [ADR 0004](./0004-vision-as-ai-gateway-capability.md) and
    [ADR 0010](./0010-ai-native-intent-orchestration.md).

## Consequences

**Easier**

- Reliability and testability: the wardrobe works with or without AI; the worker
  is unit-testable against a fake gateway; the gateway stays the cost/latency
  choke point.
- Provider independence for vision exactly as for text — swap by configuration,
  fallback and observability for free.
- The **normalization/validation layer** means a provider swap never changes
  persisted shapes, and malformed AI output can never corrupt the person model.
- **Staged seams** let one stage be optimised or replaced (e.g. add a dedicated
  detector/segmenter) without touching the others.
- The **quality gate** cuts wasted spend and raises accuracy (garbage never
  reaches the model).
- The `aiMetadata` design needs **no migration**; the column already exists.

**Harder / obligations**

- `IAiGateway` must grow the `analyzeImage` shape (additive) when the Sprint-3
  adapter lands — tracked in [0007](../0007-ai.md).
- A **vision benchmark** (golden set + scoring harness) is now a prerequisite to
  provider selection and go-live — up-front work before the pipeline ships.
- The quality gate needs an image-inspection dependency and tuned thresholds; the
  normalization layer needs a canonical **synonym/mapping table** maintained as
  providers and vocabulary evolve.
- A job runtime (BullMQ) and its operational surface (retries, dead-letter,
  Redis-as-critical) must be introduced.
- A prompt registry + golden-set evals, now **per stage** (detect + extract), must
  exist before prompts can change safely.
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

Sequenced in the [Slice-4 implementation plan](../reviews/0003-vision-pipeline-design.md#implementation-plan-slice-4).

- **Vision benchmark** — golden set + per-attribute accuracy/cost/latency harness
  → provider selection (blocks go-live; refinement 4).
- Image-quality gate — choose the inspection dependency + check set + thresholds
  (refinement 1).
- Detection and extraction **contracts** (separate interfaces) even if one adapter
  serves both first (refinement 2).
- Persona **normalization & validation** module — canonical synonym/mapping table
  - domain validators (refinement 3).
- Sprint-3 gateway adapter (text + vision) + provider data-policy review.
- Prompt registry + per-stage garment JSON Schemas + golden-set evals.
- `DetectGarmentAttributes` worker + service write-back; feature flag.
- Human-verification review UI (mobile).
- Promote Redis to a critical readiness dependency (P1-9) when the queue lands.
- Resolve the review's open questions (trigger, draft items, multi-image synthesis,
  confidence source).
