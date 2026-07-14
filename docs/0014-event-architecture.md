# 0014 — Event Architecture

Status: Living document · Milestone: M0 (Engineering Foundation)

**Architecture only. Nothing in this document is implemented in M0.** It defines
how Persona will use domain events and asynchronous processing so that, when the
first async workload lands (Media + AI, Sprint 3), it slots into a pattern that
was designed rather than improvised.

This plan is bounded by decisions already locked: the module boundaries and the
**"a module never reaches into another module's tables"** rule
([0006](./0006-backend.md)), the **BullMQ-on-Redis** queue seam
([0006](./0006-backend.md), [0003](./0003-architecture.md)), and the domain
vocabulary in [0021](./0021-persona-domain-model.md). Events are named after the
concepts in 0021; if an event and 0021 disagree on a noun, 0021 wins.

---

## 1. Why events at all

Persona's flagship flow is intrinsically multi-step and partly slow: a photo is
uploaded, vision turns it into a `WardrobeItem`, feedback later reshapes the
`StyleProfile`. Doing all of that inline in a request would couple modules,
block the user, and violate the boundary rule. Events let us:

- **Keep modules decoupled** — the producer states _what happened_; it does not
  know or call its consumers. This is the event-shaped version of the
  service-port rule: instead of Media calling Wardrobe, Media emits
  `PhotoUploaded` and whoever cares subscribes.
- **Move slow work off the request path** — AI vision, learning recomputation,
  notification dispatch, and GDPR hard-delete are jobs, not request handlers.
- **Preserve the thin client** — the client fires one intent and renders; the
  fan-out of consequences happens server-side, asynchronously.

**Non-goal:** we are **not** adopting event sourcing, a distributed message
broker (Kafka/NATS), or CQRS. Postgres remains the source of truth; events are a
delivery mechanism, not the system of record. Revisiting that is an RFC.

---

## 2. Two event planes

Persona distinguishes two kinds of "event," and they have different guarantees.

| Plane                        | Transport                                                   | Delivery                          | Use it for                                                                | Example                                                   |
| ---------------------------- | ----------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------- |
| **In-process domain events** | Nest event emitter (synchronous, same transaction boundary) | At-most-once, in-memory           | Reacting within one service boundary; deciding _whether_ to enqueue a job | A module notes something happened for its own read models |
| **Durable async jobs**       | **BullMQ on Redis**                                         | At-least-once, retried, persisted | Any cross-module or slow work (AI, learning, delivery, erasure)           | `WardrobeAnalyzed` handling that writes items             |

**Rule of thumb:** if losing the event would corrupt state or lose user work, it
is a **BullMQ job** (durable). If it is a best-effort in-boundary notification,
it may be an in-process event. Everything cross-module that matters is durable.

> The M0 code has **no emitter and no queues wired** — `REDIS_URL` is validated
> and Redis runs in local infra, but no worker or queue is registered
> ([0006](./0006-backend.md)). This document is the target those seams grow into.

---

## 3. The outbox pattern (reliability contract)

The dangerous seam in any event system is the gap between _committing a state
change_ and _publishing the event about it_. If the DB commit succeeds and the
enqueue fails (or vice-versa), state and events diverge.

Persona will use the **transactional outbox** pattern:

1. In the same Postgres transaction that writes the domain change, the owning
   module inserts a row into an **`outbox`** table (`id`, `type`, `payload`,
   `occurredAt`, `dispatchedAt?`, plus a `dedupeKey`).
2. A relay (a BullMQ repeatable job / worker) reads undispatched outbox rows and
   enqueues the corresponding BullMQ job, marking `dispatchedAt` on success.
3. Consumers are **idempotent** (§5), so re-delivery is safe.

This gives **at-least-once** publication with **exactly-once effect**. The
`outbox` table is the one shared piece of infrastructure; each module writes its
own rows through its own service — it is not a back-door into other modules' data.

> `outbox` (and any audit/erasure record from [0021](./0021-persona-domain-model.md#open-modelling-questions))
> are the first _new_ tables this architecture implies. Adding them is an RFC +
> Prisma migration in the sprint that wires the first job (Sprint 3), not an M0
> change.

---

## 4. Event catalogue

Naming convention: **`DomainConcept` + past-tense verb**, PascalCase
(`PhotoUploaded`). Events describe **facts that already happened** — never
commands (`UploadPhoto`) and never queries. Every event payload carries a common
envelope plus a typed body.

### Common envelope

```jsonc
{
  "id": "uuid", // unique event id (idempotency + tracing)
  "type": "WardrobeAnalyzed",
  "version": 1, // schema version; additive changes bump minor semantics
  "occurredAt": "ISO-8601",
  "userId": "uuid", // the owning person; every event is user-scoped
  "correlationId": "uuid", // ties the whole causal chain together (see 0015)
  "causationId": "uuid|null", // the event/request that caused this one
  "payload": {/* typed, per event below */},
}
```

`correlationId` / `causationId` make the async fan-out traceable end-to-end
(see [0015 — Observability](./0015-observability.md)). Envelope shapes will live
as zod contracts in `@persona/shared` when implemented, so producer and consumer
share one validated definition.

### Events

Legend — **Producer** = the one module that emits it (single writer);
**Consumers** = modules that react (via their own services);
**Retry** = failure policy; **Idempotency** = the dedupe key that makes
re-delivery safe.

#### `PhotoUploaded` — Sprint 3

- **Meaning** — a client finished uploading image bytes to R2 via a signed URL.
- **Producer** — **Media**.
- **Consumers** — **Persona Core** (triggers a vision-detection job).
- **Payload** — `{ storageKey, wardrobeItemId?, contentType, width, height }`.
- **Retry** — durable job; 5 attempts, exponential backoff (see §6).
- **Idempotency** — `dedupeKey = storageKey` (one analysis per stored object).
- **Async opportunity** — detection is the first true background workload.

#### `WardrobeAnalyzed` — Sprint 4

- **Meaning** — vision produced structured detection for an uploaded image.
- **Producer** — **Persona Core** (after an `IAiGateway` `vision`/`structured`
  capability call).
- **Consumers** — **Wardrobe** (creates/updates the `WardrobeItem` +
  `WardrobeImage.detectionMeta` via its service).
- **Payload** — `{ storageKey, detection: { type, color, material, formality, … }, provider }`.
- **Retry** — 5 attempts, backoff; on final failure route to a **dead-letter
  queue** and flag the image `processing_failed` for user retry.
- **Idempotency** — `dedupeKey = storageKey + detectionVersion`.
- **Async opportunity** — batch detection; re-analysis when models improve.

#### `WardrobeUpdated` — Sprint 4

- **Meaning** — the user's wardrobe changed (item added, edited, removed).
- **Producer** — **Wardrobe**.
- **Consumers** — **Memory** (may recompute `StyleProfile` if enough changed).
- **Payload** — `{ wardrobeItemId, change: "created"|"updated"|"deleted" }`.
- **Retry** — durable; 3 attempts, backoff.
- **Idempotency** — `dedupeKey = wardrobeItemId + updatedAt`.
- **Async opportunity** — debounced Style-DNA recompute (coalesce bursts).

#### `RecommendationRequested` — Sprint 7

- **Meaning** — a `prepare_my_day` intent arrived and orchestration began.
- **Producer** — **Persona Core** (on `POST /agent`).
- **Consumers** — **Analytics** (funnel timing); usually handled inline, emitted
  for observability rather than to trigger work.
- **Payload** — `{ intent: "prepare_my_day", date, hasLocation }` (no PII beyond
  `userId` in envelope).
- **Retry** — best-effort (analytics; non-blocking, see [0015](./0015-observability.md)).
- **Idempotency** — `dedupeKey = userId + date` (one request per person per day
  is the common case; not enforced as a constraint).
- **Async opportunity** — pre-warming context/caches for a scheduled morning run.

#### `RecommendationGenerated` — Sprint 7

- **Meaning** — Persona Core finished assembling a `Recommendation` (blocks ready).
- **Producer** — **Persona Core**; the `Recommendation` row is written by the
  **Recommendations** service.
- **Consumers** — **Notifications** (morning nudge), **Analytics** (latency/cost).
- **Payload** — `{ recommendationId, date, provider, latencyMs }`.
- **Retry** — durable for the notification consumer (3 attempts); best-effort for
  analytics.
- **Idempotency** — `dedupeKey = recommendationId`.
- **Async opportunity** — scheduled generation ahead of the morning nudge.

#### `RecommendationAccepted` / `RecommendationRejected` — Sprint 8

- **Meaning** — the user acted on the recommendation.
- **Producer** — **Recommendations** (on the feedback control).
- **Consumers** — **Memory** (learning), **Analytics**.
- **Payload** — `{ recommendationId, status: "accepted"|"rejected" }`.
- **Retry** — durable; 3 attempts.
- **Idempotency** — `dedupeKey = recommendationId + status` (status is terminal;
  a second accept is a no-op).
- **Async opportunity** — these are specialisations of `FeedbackReceived`;
  implementations may model them as one event with a `signal` field.

#### `FeedbackReceived` — Sprint 8

- **Meaning** — any feedback (accept/reject/rating/note) was captured.
- **Producer** — **Recommendations**.
- **Consumers** — **Memory** (append `PersonaMemory`, schedule Style-DNA
  recompute), **Analytics**.
- **Payload** — `{ recommendationId, signal, rating?, hasNote }`.
- **Retry** — durable; 5 attempts, backoff; dead-letter on exhaustion (learning
  signal must not be silently lost).
- **Idempotency** — `dedupeKey = feedbackId`.
- **Async opportunity** — the core learning loop.

#### `MemoryUpdated` — Sprint 8

- **Meaning** — the person model changed (`PersonaMemory` appended or
  `StyleProfile` recomputed).
- **Producer** — **Memory**.
- **Consumers** — **Analytics** (model-evolution metrics); future: cache
  invalidation for recommendation caches (see [0018](./0018-caching-strategy.md)).
- **Payload** — `{ change: "memory_appended"|"style_recomputed", confidence? }`.
- **Retry** — durable; 3 attempts.
- **Idempotency** — `dedupeKey = userId + change + computedAt`.
- **Async opportunity** — **invalidate** cached recommendations for the user.

#### `NotificationScheduled` — Sprint 9

- **Meaning** — a notification was queued for delivery.
- **Producer** — **Notifications** (often reacting to `RecommendationGenerated`).
- **Consumers** — the Notifications **worker** (FCM dispatch).
- **Payload** — `{ notificationId, type, deliverAt }`.
- **Retry** — durable; 5 attempts, backoff; dead-letter → `status = failed`.
- **Idempotency** — `dedupeKey = notificationId`.
- **Async opportunity** — quiet hours, batching, per-user send-time optimisation.

#### `DailyBriefGenerated` — `future` (backlog)

- **Meaning** — a broader morning digest (beyond the outfit) was produced.
- **Producer** — a future **Daily Brief** capability (backlog,
  [0011](./0011-roadmap.md)).
- **Consumers** — Notifications, Analytics.
- **Payload** — `{ briefId, date, sections: [...] }`.
- **Retry / Idempotency** — as `RecommendationGenerated`.
- **Note** — documented for completeness; **not** an MVP event. Nothing should
  depend on it.

### Erasure (cross-cutting, security-driven)

Not in the user's list but required by [0004](./0004-database.md)/[0010](./0010-security.md):

#### `UserErasureRequested` → `UserErased` — Sprint 2+ (hardens over time)

- **Meaning** — a user requested account/data erasure.
- **Producer** — **Users** (soft-delete immediately) → enqueues the hard-delete job.
- **Consumers** — a privileged **erasure worker** that cascades physical deletes
  across all tables and **purges R2 objects** within the retention window, then
  writes a tamper-evident **audit/erasure record**
  ([0021 open questions](./0021-persona-domain-model.md#open-modelling-questions)).
- **Payload** — `{ userId, requestedAt }` (no erased content, ever).
- **Retry** — durable; must be **idempotent** and re-runnable to completion.
- **Idempotency** — `dedupeKey = userId + requestedAt`; the job re-scans for
  residual data on each run.

---

## 5. Idempotency (the non-negotiable)

At-least-once delivery means **every consumer must be safe to run twice**. The
standard mechanism:

- Each event carries a stable `dedupeKey` (listed per event above).
- A consumer records processed keys (a `processed_events` table or a Redis set
  with TTL) and **skips** a key it has already handled.
- Effects are written **idempotently** where possible (upserts keyed by domain
  id, terminal state transitions that ignore repeats).

BullMQ's own `jobId` is set to the `dedupeKey` so the queue also deduplicates at
enqueue time — a belt-and-braces approach.

---

## 6. Retry, backoff, and dead-lettering

Default policy for durable jobs (tunable per queue via config, never hard-coded):

| Property        | Default                                                                                              | Rationale                                        |
| --------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Attempts        | 5 (3 for cheap idempotent updates)                                                                   | Survive transient provider/DB blips              |
| Backoff         | Exponential, base 2s, jitter                                                                         | Avoid thundering herds on a struggling provider  |
| Timeout         | Per job type (AI jobs longest)                                                                       | A stuck AI call must not hold a worker forever   |
| Dead-letter     | Dedicated failed queue + alert                                                                       | Nothing is lost silently; ops can inspect/replay |
| Poison handling | Move to DLQ after final attempt; mark the domain row (`processing_failed`) so the UI can offer retry | User-visible recoverability                      |

AI-provider retries interact with the **gateway's own fallback** ([0007](./0007-ai.md)):
the gateway handles provider-level failover _within_ a single attempt; the queue
handles _whole-job_ retries. They compose; they do not duplicate.

---

## 7. Queues (planned topology)

One BullMQ queue per coarse workload, each drained by its own worker process so
they scale and fail independently ([0016](./0016-feature-flags.md) can gate
whether a queue is active):

| Queue              | Jobs                                | Owner                     | Lands            |
| ------------------ | ----------------------------------- | ------------------------- | ---------------- |
| `media.processing` | vision detection for uploads        | Persona Core / Wardrobe   | Sprint 3–4       |
| `learning`         | Style-DNA recompute, memory updates | Memory                    | Sprint 8         |
| `notifications`    | FCM dispatch                        | Notifications             | Sprint 9         |
| `erasure`          | GDPR hard-delete cascade + R2 purge | Users (privileged worker) | Sprint 2+        |
| `outbox`           | outbox relay (repeatable)           | infra                     | with first queue |

Workers are separate entrypoints from the HTTP app (`apps/api` may expose a
`start:worker` script) but share the same modules/services — **future worker
architecture** is: same code, different process role, no business logic in the
worker shell.

---

## 8. Versioning & evolution

- Event payloads are **additive**: add optional fields freely; a breaking change
  is a **new `version`** (and, if consumers can't be migrated together, a new
  event type). Consumers ignore unknown fields.
- Contracts live in `@persona/shared` as zod schemas so both sides validate.
- New events are **new facts**, mirroring the "new reasoning = new intent name"
  rule for the API (ADR [0003](./adr/0003-hybrid-intent-api.md)). Renaming or
  removing an event is an RFC.

---

## 9. Explicit non-deliverables (M0)

- No emitter, no queues, no workers, no `outbox`/`processed_events` tables.
- No broker, no event sourcing, no CQRS.
- No consumer wiring between modules.

The first slice (an `outbox` table, the `media.processing` queue, one worker
entrypoint, and the `PhotoUploaded` → `WardrobeAnalyzed` chain) lands in
**Sprint 3** and will reference this document.

---

## Related documents

- [0006 — Backend](./0006-backend.md) · module boundaries, the BullMQ seam, worker plan
- [0007 — AI](./0007-ai.md) · gateway fallback vs. job retry
- [0015 — Observability](./0015-observability.md) · correlation/causation IDs across the fan-out
- [0017 — Error Handling](./0017-error-handling.md) · retry policies and dead-letter semantics
- [0018 — Caching](./0018-caching-strategy.md) · `MemoryUpdated` as a cache-invalidation trigger
- [0021 — Domain Model](./0021-persona-domain-model.md) · the concepts these events describe
