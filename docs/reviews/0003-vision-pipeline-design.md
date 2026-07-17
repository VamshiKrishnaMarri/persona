# 0003 — Vision Pipeline: Technical Design Review

Status: **Design review — awaiting approval** · Reviewer: Founding Engineer · Date: 2026-07-16
Scope: the end-to-end design of the garment-detection ("Vision") pipeline that
turns an uploaded photo into reviewed `WardrobeItem` attributes — provider
abstraction, gateway integration, extraction flow, confidence, human
verification, the `aiMetadata` schema, cost, latency, fallback, and
prompt/version management. **No code, dependencies, schema, or modules were
changed to produce this document.**

> Companion decision: [ADR 0011 (Proposed)](../adr/0011-vision-pipeline.md).
> Nothing here is implemented until that ADR is Accepted. This design assumes the
> Sprint-3 AI-Gateway adapter (text + vision) exists; Vision detection is the
> first _consumer_ (Slice 4). Reaffirms
> [ADR 0004](../adr/0004-vision-as-ai-gateway-capability.md): Vision is a gateway
> **capability**, not a module.

---

## Executive summary

The wardrobe is already production-ready with **manual** attribute entry (Slice
3). Vision is **purely additive**: it _proposes_ attributes from a photo to save
typing; the human always disposes. Three properties are non-negotiable:

1. **Vision never degrades the core.** If detection is slow, wrong, or entirely
   down, manual CRUD is unaffected. Detection runs **asynchronously** off the
   request path; its failure is a missing suggestion, never a broken wardrobe.
2. **Human-in-the-loop is mandatory.** The model _suggests_; a person _verifies_.
   AI output is never silently written to an item's canonical columns and never
   overwrites a user-verified field.
3. **Provider-agnostic, behind the gateway.** Detection is a `vision` +
   `structured` request to `IAiGateway` ([0007](../0007-ai.md)); only gateway
   adapters touch a vendor SDK. The provider is **chosen by benchmark** and
   swappable by configuration (Gemini a leading candidate,
   [ADR 0010](../adr/0010-ai-native-intent-orchestration.md)).

Recommendation, one line each:

- **Async, event-driven detection** (a queued job), orchestrated by Persona Core,
  writing back through the Wardrobe + Media services. Highest reliability, lowest
  coupling.
- **Extend `IAiGateway`** with one additive structured-vision method; the garment
  schema and prompt live above the gateway (caller/registry), not inside it.
- **Confidence-gated suggestions** with configurable thresholds; low-confidence
  fields are never pre-filled.
- **Versioned `aiMetadata` envelope** (JSON column already exists — no migration);
  the structured Detection Report + provenance in `WardrobeImage.detectionMeta`
  (never raw provider output).
- **Provider selection stays open pending a vision benchmark** (per-attribute
  accuracy, cost, latency on a golden set); Gemini is a leading candidate, not a
  commitment. Ordered fallback; images downscaled and content-hash-deduped to
  cap cost.
- **Consent- and privacy-gated** (photos leave to a processor): reuse the
  `photos`/`camera` consent scopes, require a provider data-policy check, align
  retention with [RFC 0001](../rfc/0001-data-retention-and-erasure.md).
- **Do not implement now.** Lands Slice 4 behind a feature flag, once this review
  and ADR 0011 are approved and the Sprint-3 gateway adapter exists.

---

## Post-approval refinements (2026-07-16)

The design was **approved with four refinements**, folded into
[ADR 0011](../adr/0011-vision-pipeline.md) and reflected throughout this review:

1. **Image-quality gate before inference** — a cheap server-side check
   (decodability, minimum resolution, size/aspect, blur/exposure) runs before any
   AI call; a failing image is never sent to a model (§2, §3).
2. **Detection separated from attribute extraction** — two distinct conceptual
   stages (presence + crop, then attributes), even if one provider serves both at
   first (§1, §2).
3. **Persona normalization & validation layer** — a domain-owned anti-corruption
   layer that maps provider vocabulary to Persona's canonical RFC 0002 shapes and
   validates before persistence; raw AI output is never written directly (§2, §6).
4. **Provider selection stays open** — decided by a vision benchmark on a golden
   set (accuracy/cost/latency); Gemini is a candidate, not a commitment (§1, §7,
   implementation plan).

The refined pipeline is five stages:
**image-quality gate → detection → extraction → Persona normalization & validation → human-verified persistence.**

---

## 1. Vision provider abstraction

Detection is "**structured output conditioned on an image**" — a multimodal
`structured` request. It is served through the existing capability boundary; no
new top-level abstraction is introduced.

Proposed **additive** growth of `IAiGateway` (design only — not written):

```ts
/** A stored image the gateway adapter will fetch server-side (never client→API bytes). */
export interface AiImageRef {
  readonly storageKey: string; // R2 key; the adapter resolves bytes via a short-lived signed URL
  readonly contentType: string;
}

export interface AiVisionRequest<T> {
  readonly images: readonly AiImageRef[];
  readonly prompt: string; // resolved from the prompt registry by name@version
  readonly system?: string;
  readonly schema: JsonSchema; // provider-agnostic JSON Schema for the structured result
  readonly maxTokens?: number;
}

export interface AiUsage {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly imageUnits?: number;
}

export interface AiStructuredResponse<T> {
  readonly data: T; // validated against `schema` before return
  readonly provider: AiProviderName; // who actually served it (observability + fallback)
  readonly model: string;
  readonly usage: AiUsage;
  readonly latencyMs: number;
}

export interface IAiGateway {
  readonly capabilities: readonly AiCapability[]; // must include 'vision' + 'structured'
  generateText(request: AiTextRequest): Promise<AiTextResponse>;
  analyzeImage<T>(request: AiVisionRequest<T>): Promise<AiStructuredResponse<T>>;
}
```

Boundaries:

- The **gateway is domain-agnostic**: it takes images + a prompt + a JSON Schema
  and returns validated JSON. It knows nothing about "garments."
- The **garment schema + prompt** live above the gateway (in the Vision
  orchestration / prompt registry), so the domain shape (RFC 0002 attributes) is
  owned by the domain, not the vendor layer.
- Adapters (`gemini`, later `vertex`/`openrouter`/`claude`/`local`) are the only
  code importing a vendor SDK; each translates `AiVisionRequest` to/from the
  provider and **fetches image bytes server-side** from R2. Client bytes still
  never transit the API request path ([0010](../0010-security.md)); the AI read is
  a server-internal R2 read.

## 2. AI Gateway integration (who calls what, when)

Detection is **orchestrated by Persona Core** (ADR 0004) as an **asynchronous
job**, not a synchronous request handler.

```mermaid
flowchart TD
  A[Client uploads photo to R2 + completes] --> B[Link image / analyze action]
  B --> C[Enqueue DetectGarmentAttributes job]
  C --> Q{Image quality gate}
  Q -- fail --> QR[status rejected_quality — ask user to retake]
  Q -- pass --> DET[Stage 1 detection — garment present + region/crop]
  DET --> EXT[Stage 2 extraction — IAiGateway.analyzeImage prompt@version + schema]
  EXT --> N[Persona normalization + validation — map to RFC 0002, validate]
  N --> MI[Write WardrobeImage.detectionMeta — Detection Report, quality, provenance]
  N --> AI[Write WardrobeItem.aiMetadata — normalized suggestions, status suggested]
  AI --> J[Client shows suggestions — human verification]
```

Stages 1 and 2 may be one provider call in the first implementation but remain
separate contracts (refinement 2); the normalization/validation node is the
anti-corruption layer (refinement 3); the quality gate (refinement 1) precedes
any model call.

- **Trigger.** An explicit **analyze action** (recommended) — the user asks for
  suggestions after attaching a photo — so detection is consent-visible and
  user-initiated. (Auto-detect-on-link is possible later behind the same job; the
  explicit action keeps cost and privacy under user control for MVP.)
- **Queue.** BullMQ on Redis (already the planned job substrate,
  [0014](../0014-event-architecture.md)); this is when Redis becomes load-bearing
  → promote it to a **critical** readiness dependency (TECH_DEBT P1-9, ADR 0009).
- **Write-back path.** The worker persists **only through the Wardrobe and Media
  services** — Persona Core owns no table (ADR 0004). Raw model output → Media
  (`WardrobeImage.detectionMeta`); normalized item-level suggestions → Wardrobe
  (`WardrobeItem.aiMetadata`).
- **No synchronous `/agent` intent for MVP.** A `analyze_garment` intent could
  wrap this later for a conversational surface; the async job is the substrate
  either way.

## 3. Attribute extraction flow

1. Image is uploaded, `complete`d (HEAD-validated, P1-4), and associated with an
   item (existing Slice-3 flow).
2. User invokes **analyze**; the system enqueues `DetectGarmentAttributes { userId, itemId, imageId }`
   and immediately sets `aiMetadata.status = "pending"`.
3. Worker resolves the prompt `garment-detect@<version>` and the garment JSON
   Schema, then calls `gateway.analyzeImage`.
4. The adapter fetches bytes from R2, (optionally) **downscales** to the model's
   effective resolution, calls the provider, and returns validated structured
   JSON + `usage`/`latencyMs`/`provider`.
5. The worker **maps** provider output → RFC 0002 attributes with a confidence
   per field, applies **thresholds** (§4), and writes:
   - `WardrobeImage.detectionMeta` — the structured Detection Report (boxes if
     any) + quality + provenance (audit/repro; per image). Never the raw blob.
   - `WardrobeItem.aiMetadata` — the normalized suggestion envelope (§6),
     `status = "suggested"`.
6. **Suggestions do not mutate canonical columns.** They live in `aiMetadata`
   until a human accepts them (§5).

Detectable attributes (map to RFC 0002): `category`, `subcategory`,
`primaryColorFamily`, `colors[]`, `pattern`, `materials[]` (weak — often not
visually determinable), `formality`, `seasons`, `occasions`. **Not** reliably
detectable and left to the user: `brand`, `size`, `condition`, `provenance`.

## 4. Confidence scoring

- Every suggested field carries a **confidence in [0,1]**. Where the provider
  exposes token/logit scores they seed it; otherwise the model **self-reports**
  per-field confidence via the schema, treated as a **heuristic, not a
  calibrated probability**.
- **Thresholds (configuration, not code):**

| Band       | Range     | Behaviour                                              |
| ---------- | --------- | ------------------------------------------------------ |
| **High**   | ≥ 0.85    | Pre-fill as an accepted-by-default suggestion.         |
| **Medium** | 0.50–0.85 | Show as a suggestion, flagged "please confirm."        |
| **Low**    | < 0.50    | Do **not** pre-fill; leave the field for manual entry. |

- **Item-level confidence** = the confidence of `category` (the pivot field); if
  `category` is low, the whole result is treated as low-trust.
- **Calibration loop.** Human accept/edit/reject signals (§5) are logged per
  attribute; the observed acceptance rate per band is reviewed and thresholds/
  prompts tuned. We explicitly **do not trust self-reported confidence blindly**
  — it is validated against real acceptance data ([0015](../0015-observability.md)).

## 5. Human verification workflow

The wardrobe's data quality depends on a person confirming attributes. AI is a
**typing accelerator**, not an authority.

- **States** (`aiMetadata.status`): `pending` → `suggested` → `verified`
  (or `failed`). An item created manually with no detection simply has no
  `aiMetadata` and is treated as user-authored.
- **Review UI** (design intent; built in Slice 4): the item detail shows
  suggested fields with their confidence band; the user **accepts all**, **edits**,
  or **rejects** per field.
- On confirm, the accepted/edited values are written to the item's **canonical
  columns** via the normal `PATCH` path; `aiMetadata.review` records what the AI
  proposed vs. what the human chose, and `status = "verified"`.
- **Guardrails:**
  - AI never writes canonical columns directly — only `aiMetadata`.
  - Re-running detection **never overwrites a `verified` field**; it may fill
    empty fields or attach a fresh suggestion set for re-review.
  - Low-confidence fields require an explicit human choice before `verified`.
- **Feedback value.** The proposed-vs-chosen diff is a clean training/tuning
  signal and a future input to Memory/StyleProfile (Sprint 5+) — captured, not
  used yet.

## 6. `aiMetadata` schema

`WardrobeItem.aiMetadata` is an existing **JSON** column (RFC 0002; empty until
now) — **no migration required**. It holds a **versioned envelope**:

```json
{
  "schemaVersion": 1,
  "status": "suggested",
  "sourceImageId": "3f2a…",
  "detectedAt": "2026-08-01T09:15:00Z",
  "model": {
    "provider": "gemini",
    "model": "gemini-2.5-flash",
    "promptVersion": "garment-detect@1"
  },
  "latencyMs": 1840,
  "usage": { "inputTokens": 1120, "outputTokens": 340, "imageUnits": 1 },
  "attributes": {
    "category": { "value": "top", "confidence": 0.97 },
    "subcategory": { "value": "oxford shirt", "confidence": 0.9 },
    "primaryColorFamily": { "value": "blue", "confidence": 0.88 },
    "colors": {
      "value": [{ "family": "blue", "name": "navy", "hex": "#1f3a5f" }],
      "confidence": 0.8
    },
    "pattern": { "value": "solid", "confidence": 0.9 },
    "materials": { "value": [{ "name": "cotton" }], "confidence": 0.35 },
    "formality": { "value": "smart_casual", "confidence": 0.6 },
    "seasons": { "value": ["all_season"], "confidence": 0.5 },
    "occasions": { "value": ["work", "casual"], "confidence": 0.55 }
  },
  "review": { "verifiedAt": null, "acceptedFields": [], "editedFields": [] },
  "warnings": []
}
```

- **`schemaVersion`** gates forward-compatible evolution; readers ignore unknown
  fields, and a bump is required for a breaking shape change.
- **Split of concerns.** `WardrobeImage.detectionMeta` (Media-owned) holds the
  **structured, per-image Detection Report** + quality + provenance (boxes if
  any) — never the untouched provider JSON; `WardrobeItem.aiMetadata`
  (Wardrobe-owned) holds the
  **item-level, normalized** suggestion the human reviews. An item with multiple
  photos synthesizes to one `aiMetadata`.
- **Querying.** `aiMetadata` is not indexed. If we later need to query by AI
  attributes (e.g., "all low-confidence items"), promoting a `reviewStatus` enum
  column + index is a **schema change → RFC** (deferred; not needed for Slice 4).
- Erasure: `aiMetadata`/`detectionMeta` are user data and are removed with the
  user under [RFC 0001](../rfc/0001-data-retention-and-erasure.md).

## 7. Cost estimation

Figures below are **illustrative order-of-magnitude estimates** using
representative Gemini 2.5 Flash rates; **live pricing must be confirmed before
launch**. The point is the shape and the controls, not the exact cent.

Per-detection model (one image, one item):

| Component          | Estimate                                              |
| ------------------ | ----------------------------------------------------- |
| Image input        | one downscaled image ≈ a few hundred–~1k input tokens |
| Prompt input       | ~0.3–0.8k tokens (instruction + schema)               |
| Output             | ~0.3–0.6k tokens (structured JSON)                    |
| **Total**          | ≈ **1.5–2.5k tokens** per detection                   |
| **Cost/detection** | ≈ **$0.0003–$0.001** at representative Flash rates    |

Projection (single detection per item, Flash):

| Detections / month | Approx. cost / month |
| ------------------ | -------------------- |
| 10,000             | ~$3–$10              |
| 100,000            | ~$30–$100            |
| 1,000,000          | ~$300–$1,000         |

**Cost controls (design):**

- **Flash by default**; escalate to Pro only on low-confidence retry, not routinely.
- **Downscale** images before sending (image tokens dominate); one image per
  detection unless multi-image materially improves accuracy.
- **Content-hash dedupe**: never re-detect a byte-identical image; cache the
  result keyed by `(storageKey/hash, promptVersion)`.
- **Retry cap** (§9) so failures can't fan out cost.
- Cost is metered at the **gateway choke point** per provider/capability/intent
  ([0007](../0007-ai.md), [0015](../0015-observability.md)) and tracked against the
  [performance/cost budget](../0019-performance-budget.md).

## 8. Latency targets

Because detection is asynchronous, the user-facing metric is **"time until
suggestions appear,"** with an optimistic "analyzing…" state.

| Metric (image-linked → suggestions ready) | Target |
| ----------------------------------------- | ------ |
| P50                                       | < 3 s  |
| P95                                       | < 8 s  |
| P99                                       | < 15 s |
| Provider call timeout (per attempt)       | 20 s   |

- Budget breakdown: queue wait + R2 fetch/downscale (~200–600 ms) + provider
  vision call (~1–3 s typical for Flash) + schema validation + write-back.
- A hard **per-attempt timeout** (20 s) triggers fallback (§9); total wall-clock
  is bounded by attempts × timeout.
- Targets are registered in the [performance budget](../0019-performance-budget.md);
  measured at the gateway and the worker.
- A synchronous variant (if ever added) needs a tighter P95 (< 5 s) or streaming;
  out of scope for MVP.

## 9. Fallback strategy

Layered, and always degrading to the **manual baseline** (Slice 3), which is
fully functional without AI.

1. **Provider fallback (gateway).** Ordered chain per capability
   ([0007](../0007-ai.md)): the **benchmark-selected primary** vision provider →
   next configured provider on error/timeout/rate-limit. Callers are unaware
   except `provider` in the response. (Provider is chosen by the Phase-1
   benchmark, not pre-committed — see the implementation plan.)
2. **Structured-validation repair.** If the model returns JSON that fails the
   schema, retry **once** with a repair instruction; still failing → treat as a
   detection failure.
3. **Job retry.** BullMQ retries with exponential backoff up to **N (≈3)**
   attempts; beyond that the job is dead-lettered.
4. **Graceful terminal state.** On exhaustion: `aiMetadata.status = "failed"`,
   the item stays a normal manual item, and the UI shows "auto-detect unavailable
   — add details manually." **No user-visible error blocks the wardrobe.**
5. **Partial acceptance.** A result missing some fields is still useful:
   high-confidence fields are offered; absent fields fall back to manual.

## 10. Prompt / version management

Prompts are **versioned, auditable artifacts owned by the AI Gateway** (the
future gateway responsibility recorded in [0007](../0007-ai.md)); no caller
hardcodes prompt text.

- **Registry.** A garment-detection template addressed as `garment-detect@<n>`,
  paired with the garment JSON Schema. Stored in-repo (versioned files) and
  resolved by the gateway by name + version. Later, LangSmith may add tracing/
  evals **behind** this (deferred, [ADR 0010](../adr/0010-ai-native-intent-orchestration.md)).
- **Reproducibility.** Every detection stamps `model.promptVersion` into
  `aiMetadata` and `detectionMeta`, so any suggestion is traceable to the exact
  prompt + model that produced it — enabling rollback and A/B.
- **Change gate.** A prompt change bumps the version and must pass a lightweight
  **eval harness** (a small golden set of labeled garment photos with expected
  attributes) before it becomes the default. Old versions remain resolvable.
- **Separation.** Prompt engineering never leaks into domain services; they ask
  for a capability and receive validated structured data.

---

## Privacy, consent & security (gating)

Sending user garment photos to a third-party processor is a **data-processing
decision**, not a technical detail:

- **Consent.** Gate detection on the existing `photos` / `camera` consent scopes
  (Consent ledger, [ADR 0005](../adr/0005-session-and-consent-entities.md)); no
  detection without an active grant.
- **Provider data policy.** Require a provider/DPA guarantee of **no training on
  our data** and acceptable retention before any hosted intermediary
  (Vertex/OpenRouter) is used — the go/no-go already flagged in
  [ADR 0010](../adr/0010-ai-native-intent-orchestration.md).
- **Minimization.** Prefer garment-cropped images; avoid sending incidental
  faces/background where feasible.
- **Retention.** Raw provider payloads and `aiMetadata` follow
  [RFC 0001](../rfc/0001-data-retention-and-erasure.md) (erased with the user).

## Risks & mitigations

| Risk                                       | Mitigation                                                             |
| ------------------------------------------ | ---------------------------------------------------------------------- |
| Model attributes are subtly wrong          | Human verification is mandatory; low confidence never pre-fills.       |
| Self-reported confidence is miscalibrated  | Treat as heuristic; tune thresholds against real acceptance data.      |
| Cost runaway                               | Flash default, downscale, dedupe cache, retry cap, gateway metering.   |
| Provider outage                            | Ordered fallback; graceful degrade to manual; wardrobe never blocked.  |
| Privacy exposure via third-party processor | Consent gate + DPA/no-train + minimization + retention alignment.      |
| Redis becomes load-bearing (queue)         | Promote Redis to a critical readiness dep (P1-9) when the queue lands. |

## Implementation plan (Slice 4)

Not started — sequenced for when Slice 4 is approved. Ordered so **provider
selection is decided by data**, and each stage is built behind the gateway and a
feature flag. No production code until the revised [ADR 0011](../adr/0011-vision-pipeline.md)
is approved.

**Phase 0 — Prerequisites (gating).**

1. Sprint-3 gateway adapter (text + vision) exists and is provider-agnostic
   (`IAiGateway.analyzeImage`).
2. Provider **data-policy / privacy go/no-go** for any hosted intermediary
   (no-training, retention) — [ADR 0010](../adr/0010-ai-native-intent-orchestration.md).
3. Consent gating wired to the `photos` / `camera` scopes.

**Phase 1 — Benchmark & contracts (decides the provider — refinements 2 & 4).**

4. Assemble a **golden set** of labeled garment photos (diverse categories,
   colours, lighting, on/off-body).
5. Build a scoring harness: **per-attribute accuracy, cost, and latency** across
   candidate providers.
6. Define the **detection** and **extraction** contracts (separate interfaces),
   the garment JSON Schema, and per-stage prompts.
7. Run the benchmark → **select provider(s)** for detection and extraction (they
   may differ); record the outcome in a short ADR-0011 update.

**Phase 2 — Pipeline, behind a feature flag (refinements 1 & 3).**

8. **Image-quality gate** — inspection dependency + thresholds (reject → retake).
9. `DetectGarmentAttributes` worker: quality → detection → extraction via the
   gateway.
10. **Persona normalization & validation** module — canonical synonym/mapping
    table + domain validators; raw AI output never persisted directly.
11. Write-back via the Wardrobe + Media services; versioned `aiMetadata` envelope
    - `detectionMeta`.
12. BullMQ wiring + retries/dead-letter; promote Redis to a **critical** readiness
    dependency (P1-9).

**Phase 3 — Verification UX & rollout.**

13. Human-verification review UI (mobile): accept / edit / reject per field.
14. Enable behind the flag for a cohort; measure acceptance, cost, latency; tune
    thresholds/prompts via the calibration loop.
15. Only then consider auto-detect-on-link and/or a conversational
    `analyze_garment` intent.

**Definition of done:** benchmark-selected provider(s); quality + detection +
extraction + normalization/validation stages covered by unit + integration
tests; full flow verified against real Neon + R2; docs parity; CI green;
shipped behind a feature flag.

## Open questions (for the Slice-4 kickoff)

1. **Trigger:** explicit analyze action (recommended) vs. auto-on-link.
2. **Draft items:** does analyze create a draft item, or return suggestions for a
   not-yet-persisted item?
3. **Multi-image synthesis:** how to combine detections from several photos of one
   item (first-photo-wins vs. merge).
4. **Confidence source:** provider scores where available vs. self-report only.
5. **Provider(s):** resolved by the Phase-1 benchmark (accuracy/cost/latency), not
   pre-committed; detection and extraction may use different providers.
