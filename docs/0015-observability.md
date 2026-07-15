# 0015 — Observability

Status: Living document · Milestone: M0 (Engineering Foundation)

**Architecture only.** M0 ships a dependency-free health endpoint and the
built-in Nest logger; nothing else here is wired. This document defines the
target so that observability is designed in from the first real request path
(Auth, Sprint 2) rather than retrofitted before beta.

Observability answers three questions in production: **Is it up?** (health),
**What happened to _this_ request?** (logs + traces), and **Is it getting
worse?** (metrics). Persona treats all three as first-class, because the product
makes **paid, latency-sensitive AI calls** — you cannot operate that blind.

Locked platform choices this builds on ([0003](./0003-architecture.md)):
**PostHog** (product analytics), **Sentry** (error monitoring). The **AI Gateway
is the single choke point** for all AI traffic and therefore the natural place to
measure AI cost/latency/reliability ([0007](./0007-ai.md)).

---

## 1. Principles

1. **Structured over prose.** Every log line is JSON with stable fields — never a
   hand-formatted string. Logs are queried, not read.
2. **One correlation id per causal chain.** A request and every async job it
   spawns share a `correlationId` so the whole story is reconstructable
   ([0014](./0014-event-architecture.md)).
3. **Never log secrets or raw PII.** [0010](./0010-security.md) is binding:
   no tokens, no raw images, no full email in logs. Redaction is enforced at the
   logger, not left to the caller.
4. **Observability is non-blocking.** Analytics/telemetry never sit on the
   request's critical path or fail it (see [0017](./0017-error-handling.md) —
   telemetry errors are swallowed and self-reported, never propagated).
5. **Measure the money.** AI spend and latency are business metrics, not just ops
   metrics; they are tracked per provider, capability, and intent.
6. **Vendor-swappable.** Like the AI boundary, telemetry sits behind thin
   interfaces so Sentry/PostHog/OTel can be swapped or added without touching
   business code.

---

## 2. Logging

### Strategy

- **Library (planned):** replace the default Nest `Logger` with **`pino`** via
  `nestjs-pino` — structured, fast, low-overhead. _(Not installed in M0; adding
  it is an RFC-backed dependency change in Sprint 2, when the first real request
  paths appear.)_
- **Format:** JSON in all environments; pretty-printed via `pino-pretty` **only**
  in local dev (never in prod).
- **Levels:** `fatal` (process-ending), `error` (handled failure needing
  attention), `warn` (degraded but continuing — e.g. AI fallback fired), `info`
  (lifecycle + request summary), `debug` (dev only). Default prod level `info`,
  configurable via env.
- **Transport:** stdout → the platform log pipeline (Railway). No file logging in
  containers.

### Standard log fields

Every line carries at least:

```jsonc
{
  "level": "info",
  "time": "ISO-8601",
  "service": "api", // or "worker:media.processing"
  "env": "production",
  "requestId": "uuid", // per HTTP request
  "correlationId": "uuid", // per causal chain (spans async jobs)
  "userId": "uuid|anonymous", // never email/PII
  "module": "recommendations",
  "msg": "recommendation generated",
  "durationMs": 812, // where meaningful
}
```

### Correlation & request IDs

- A **`RequestIdMiddleware`/interceptor** assigns `requestId` (or honours an
  inbound `X-Request-Id`) and establishes `correlationId` (new for a fresh
  request; inherited for downstream work).
- IDs propagate via **`AsyncLocalStorage`** so any log line, anywhere in the call
  tree, carries them without threading a context object through every function.
- When work is enqueued ([0014](./0014-event-architecture.md)), `correlationId`
  and `causationId` are copied into the job payload; the worker re-establishes the
  same ALS context. The chain `POST /agent → RecommendationGenerated →
NotificationScheduled → FCM dispatch` is one queryable `correlationId`.
- The API returns `X-Request-Id` on every response so a user-reported issue maps
  to exact logs.

### Redaction

`pino` redaction paths configured centrally for: `authorization`, `*.token`,
`*.password`, `*.email` (hash or drop), `*.storageKey` (allowed — it's a
reference, not bytes, but never the bytes themselves), AI prompts/responses
(log lengths/hashes, not content, unless a debug flag is explicitly set in dev).

---

## 3. Metrics

### What we measure

| Category           | Metrics                                                                                                         | Source                                           |
| ------------------ | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| **HTTP**           | request rate, error rate, p50/p95/p99 latency per route                                                         | interceptor                                      |
| **AI (the money)** | tokens & requests per provider/capability/intent, cost estimate, TTFT, total latency, fallback rate, error rate | **AI Gateway** ([0007](./0007-ai.md))            |
| **Queue**          | job throughput, wait time, processing time, retries, dead-letter count per queue                                | BullMQ ([0014](./0014-event-architecture.md))    |
| **DB**             | query latency, pool utilisation, slow-query count                                                               | Prisma middleware                                |
| **Cache**          | hit/miss ratio per namespace, evictions                                                                         | cache layer ([0018](./0018-caching-strategy.md)) |
| **Business**       | recommendations/day, acceptance rate, time-to-first-recommendation                                              | derived from PostHog events                      |

### Delivery

- Metrics are emitted as structured events; the initial implementation can derive
  operational dashboards from **structured logs + PostHog**, with a dedicated
  metrics backend (Prometheus/OTel metrics) added when volume justifies it.
- The **performance budgets** in [0019](./0019-performance-budget.md) are the SLOs
  these metrics are measured against; breaching a budget is an alert.

---

## 4. Tracing

- **Concept:** a trace is the tree of spans for one `correlationId` — HTTP
  handler → domain services → `IAiGateway` call → provider HTTP → DB queries, and
  onward into any spawned jobs.
- **M0/near-term:** correlation IDs + structured logs give "poor-man's tracing"
  (filter by `correlationId`, order by time). Adequate through early sprints.
- **Target:** **OpenTelemetry** spans (see §8). The gateway, Prisma, and queue
  boundaries are the key auto-instrumentation points.

---

## 5. Health & readiness

| Endpoint          | Purpose                               | Checks                                      | Status         |
| ----------------- | ------------------------------------- | ------------------------------------------- | -------------- |
| `GET /api/health` | **Liveness** — is the process up?     | none (dependency-free)                      | ✅ implemented |
| `GET /api/ready`  | **Readiness** — can it serve traffic? | critical (Postgres) + optional (Redis) deps | ✅ implemented |

The split is deliberate ([0006](./0006-backend.md)): liveness must **not** depend
on Postgres/Redis (the app boots lazily without them, [0004](./0004-database.md)),
so an orchestrator's liveness probe doesn't kill a pod during a transient DB blip.
Readiness _does_ check dependencies and gates load-balancer traffic. Health/ready
responses are never cached and never authenticated.

**Readiness classifies dependencies** (ADR [0009](./adr/0009-readiness-dependency-classification.md)):
a **critical** dependency down → `unavailable` / `503`; an **optional** one down
→ `degraded` / `200` (still ready). A dependency is optional until a shipped
feature depends on it, then promoted to critical.

- **Critical:** Postgres (`SELECT 1`).
- **Optional:** Redis (`PING`) — no request path uses it yet; promote to critical
  when caching/queues become load-bearing.

```jsonc
// GET /api/ready
{
  "status": "healthy" | "degraded" | "unavailable",
  "dependencies": {
    "critical": { "postgres": "up" },
    "optional": { "redis": "up" }
  }
}
```

---

## 6. Error reporting — Sentry

- **Scope:** unhandled exceptions and explicitly-reported handled errors, from
  both the API and workers.
- **Integration point:** the **global exception filter** ([0017](./0017-error-handling.md))
  decides what reaches Sentry. `DomainError`s (expected, 4xx) are **not** reported
  as errors; `INTERNAL` (5xx) and infrastructure/provider failures **are**.
- **Context attached:** `requestId`, `correlationId`, `userId` (id only), route,
  release/version (see [0020](./0020-release-strategy.md)) — so Sentry issues map
  to a deploy.
- **Scrubbing:** Sentry `beforeSend` strips PII/secrets, mirroring the log
  redaction list. Same policy, two sinks.
- **Config:** `SENTRY_DSN` is a forward-referenced secret in `.env.example`;
  absent in dev by default (Sentry disabled locally).

---

## 7. Product analytics — PostHog

- **Purpose:** the product funnel and learning-loop health, distinct from ops.
- **Ownership:** the **Analytics** module ([0006](./0006-backend.md)) is the only
  emitter; **it must not block request paths or own domain data.** Events are
  fire-and-forget (queued/batched), never awaited on the critical path.
- **Event taxonomy** (mirrors domain events, [0014](./0014-event-architecture.md),
  but analytics-shaped and PII-free):

  | Event                                   | When                         | Key properties      |
  | --------------------------------------- | ---------------------------- | ------------------- |
  | `onboarding_completed`                  | user finishes setup          | steps, durationMs   |
  | `photo_uploaded`                        | upload succeeds              | count               |
  | `wardrobe_item_detected`                | detection writes an item     | type, confidence    |
  | `recommendation_requested`              | `POST /agent` prepare_my_day | hasLocation         |
  | `recommendation_generated`              | answer assembled             | latencyMs, provider |
  | `recommendation_accepted` / `_rejected` | feedback                     | rating?             |
  | `style_profile_recomputed`              | learning loop                | confidence          |

- **Identity:** PostHog `distinct_id` = `userId` (a UUID, not email). Client-side
  and server-side events share the id so the funnel is continuous.
- **Config:** `POSTHOG_KEY` forward-referenced; analytics no-ops without it.

---

## 8. Future OpenTelemetry readiness

We adopt OTel **conventions now** so the migration is configuration, not rework:

- **Semantic field names** (`service.name`, `http.route`, etc.) in logs today map
  cleanly to OTel resource/span attributes.
- **Correlation id ≈ trace id**: the `correlationId` model is trace-shaped, so it
  becomes (or maps to) an OTel `traceId`; `causationId` ≈ parent span.
- **Boundary instrumentation points** (gateway, Prisma, BullMQ, HTTP) are already
  the choke points where OTel auto-instrumentation attaches.
- **Vendor neutrality:** exporting to an OTel collector lets Sentry/PostHog/any
  APM receive the same telemetry without code changes — consistent with
  "everything replaceable" ([0001](./0001-foundation.md)).

Adopting the OTel SDK is a future RFC-backed dependency addition (targeted around
Sprint 9 / pre-beta observability hardening, [0011](./0011-roadmap.md)).

---

## 9. Explicit non-deliverables (M0)

- No `pino`/Sentry/PostHog/OTel dependencies installed or wired.
- No readiness endpoint, no metrics backend, no tracing SDK.
- Only the dependency-free `GET /api/health` and the built-in logger exist today.

---

## Related documents

- [0007 — AI](./0007-ai.md) · the gateway as the AI observability choke point
- [0014 — Event Architecture](./0014-event-architecture.md) · correlation/causation across async work
- [0017 — Error Handling](./0017-error-handling.md) · what gets reported vs. swallowed
- [0019 — Performance Budget](./0019-performance-budget.md) · the SLOs metrics are judged against
- [0010 — Security](./0010-security.md) · the redaction / no-PII-in-logs mandate
