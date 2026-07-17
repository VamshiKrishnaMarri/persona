# Validation 0002 — Wardrobe-Journey Analytics Events

Status: **Catalog — ready to instrument** · Phase: Product Validation · Date: 2026-07-17
Scope: the analytics event contract for the onboarding → wardrobe-creation
journey, so the [success metrics](./0001-usability-study.md#7-success-metrics-beta-go-no-go)
are measurable in the beta. This **defines** the events; wiring them into the
flows is a scoped implementation task gated by the
[Beta Readiness Checklist](./0004-beta-readiness-checklist.md). No product
features here.

> Extends the taxonomy in [0015 §7](../0015-observability.md) (PostHog). Same
> rules: the **Analytics module is the only emitter**, events are
> **fire-and-forget** (never on the request path), **PII-free**, and
> `distinct_id = userId` (a UUID, not email).

---

## 1. Rules (inherited from 0015)

- **Consent-gated.** Emit only when the user's `analytics` consent is granted
  (Consent ledger, [ADR 0005](../adr/0005-session-and-consent-entities.md)).
  Server checks the ledger; the client honours the same flag.
- **PII-free.** No email, no display name, **no free-text** (garment names,
  brands), **no image bytes**. Allowed properties: enums, counts, booleans,
  durations, confidences, and opaque UUIDs (`itemId`/`imageId`).
- **Non-blocking.** Queued/batched; a failure to emit never affects the request.
- **Continuous funnel.** Client and server events share `userId` so the funnel is
  end-to-end.

## 2. Event catalog

`C` = emitted client-side, `S` = server-side.

### Onboarding

| Event                       | Side | When                    | Properties                       |
| --------------------------- | ---- | ----------------------- | -------------------------------- |
| `onboarding_started`        | C    | first-run flow opens    | —                                |
| `onboarding_step_completed` | C    | a step is finished      | `step` (enum), `durationMs`      |
| `onboarding_consent_set`    | C    | a consent toggled       | `scope` (enum), `granted` (bool) |
| `onboarding_completed`      | C    | setup finished          | `steps`, `durationMs`            |
| `onboarding_abandoned`      | C    | flow closed before done | `lastStep` (enum)                |

### Wardrobe creation

| Event                   | Side | When                          | Properties                                            |
| ----------------------- | ---- | ----------------------------- | ----------------------------------------------------- |
| `item_create_started`   | C    | "add item" opened             | `source` (`manual` \| `photo`)                        |
| `photo_uploaded`        | S    | upload confirmed (`complete`) | `sizeBytes`, `contentType`                            |
| `wardrobe_item_created` | S    | item persisted                | `source`, `category`, `hadImage` (bool), `durationMs` |
| `item_create_abandoned` | C    | left before saving            | `source`, `lastStage` (enum)                          |

### AI analysis + human verification (only when Vision is enabled)

| Event                               | Side | When                              | Properties                                                                                |
| ----------------------------------- | ---- | --------------------------------- | ----------------------------------------------------------------------------------------- |
| `garment_analysis_requested`        | S    | `POST /analysis/garment` accepted | `itemId`                                                                                  |
| `garment_analysis_rejected_quality` | S    | quality gate failed               | `reasons` (enum[])                                                                        |
| `garment_analysis_suggested`        | S    | suggestions written               | `provider`, `model`, `promptVersion`, `attributeCount`, `overallConfidence`, `latencyMs`  |
| `garment_analysis_failed`           | S    | pipeline error                    | `stage` (enum)                                                                            |
| `suggestion_field_action`           | C    | user reviews one field            | `attribute` (enum), `action` (`accepted` \| `edited` \| `cleared`), `suggestedConfidence` |
| `wardrobe_item_verified`            | S    | `POST …/verify`                   | `itemId`, `acceptedFieldCount`, `editedFieldCount`                                        |

### Lifecycle

| Event                     | Side | When              | Properties          |
| ------------------------- | ---- | ----------------- | ------------------- |
| `wardrobe_item_updated`   | S    | PATCH             | `changedFieldCount` |
| `wardrobe_item_archived`  | S    | status → archived | —                   |
| `wardrobe_item_favorited` | S    | favourite toggled | `isFavorite` (bool) |
| `wardrobe_item_deleted`   | S    | soft delete       | —                   |

## 3. How events power the metrics

| Metric                      | Derivation                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------ |
| Onboarding completion       | `onboarding_completed` ÷ `onboarding_started`                                        |
| Activation                  | count distinct users with ≥ 5 `wardrobe_item_created`                                |
| Time per garment (manual)   | median `wardrobe_item_created.durationMs` where `source=manual`                      |
| Time per garment (AI)       | median (`wardrobe_item_verified` ts − `item_create_started` ts) where `source=photo` |
| Correction rate             | Σ `suggestion_field_action.action∈{edited,cleared}` ÷ Σ suggestions                  |
| AI accuracy (per attribute) | `accepted` ÷ total `suggestion_field_action` grouped by `attribute`                  |
| Abandonment                 | `item_create_abandoned` ÷ `item_create_started`                                      |
| Quality-gate rejection      | `garment_analysis_rejected_quality` ÷ `garment_analysis_requested`                   |
| Analysis latency P95        | P95 of `garment_analysis_suggested.latencyMs`                                        |

## 4. Instrumentation notes (for the wiring task)

- Server events emit from the **Analytics module** via a typed
  `track(event, userId, props)` port (a PostHog adapter behind an interface,
  [0015](../0015-observability.md)); the existing services call it after their
  writes succeed. Provenance already carries `provider`/`model`/`promptVersion`
  (ADR 0011), so the analysis events are a direct projection.
- Client events use the same event names via the PostHog SDK, gated on the
  `analytics` consent flag returned at login/onboarding.
- `POSTHOG_KEY` is forward-referenced ([0015](../0015-observability.md)); with no
  key, analytics no-ops (safe in dev). Set it for the beta.
