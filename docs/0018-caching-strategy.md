# 0018 — Caching Strategy

Status: Living document · Milestone: M0 (Engineering Foundation)

**Architecture only. No cache is implemented in M0.** Redis runs in local infra
and `REDIS_URL` is validated at boot, but **no client, no keys, and no cache
reads/writes exist yet** ([0006](./0006-backend.md)). This document defines what
Persona caches, where the boundaries are, how invalidation works, and the key/TTL
conventions — so that when caching lands (with the first expensive read paths,
Sprint 3+), it is consistent and safe rather than ad-hoc.

Caching is a **performance and cost** tool ([0019](./0019-performance-budget.md)):
it protects latency budgets and, critically, **avoids repeated paid AI calls**.
It is never a source of truth — **Postgres and R2 remain authoritative**; a cache
miss must always be safe.

---

## 1. Principles

1. **Cache is disposable.** Flushing Redis entirely must only cost latency, never
   correctness. No data lives _only_ in the cache.
2. **Explicit boundaries, single owner.** Each cache namespace is owned by exactly
   one module — the same module that owns the underlying data
   ([0006](./0006-backend.md), [0021](./0021-persona-domain-model.md)). No module
   caches another module's data.
3. **Invalidate on the event, not on a guess.** Writes and domain events
   ([0014](./0014-event-architecture.md)) drive invalidation; TTL is a safety net,
   not the primary mechanism for data that changes.
4. **Never cache secrets or PII beyond need.** Cached values follow the same
   redaction/erasure rules as the DB ([0010](./0010-security.md)); erasure must
   purge cache entries too.
5. **Fail open.** A Redis outage degrades to direct DB/provider reads (slower),
   never an error — the cache layer catches its own failures
   ([0017](./0017-error-handling.md)).
6. **Measure hit rate.** Every namespace reports hit/miss
   ([0015](./0015-observability.md)); a cache with a poor hit rate is removed, not
   kept for comfort.

---

## 2. Redis: one instance, many roles

Redis (managed in production, [0003](./0003-architecture.md)) serves several
distinct concerns. They share an instance but are **logically separated by key
prefix** and documented here so they don't collide:

| Role                                | This doc?                                                         | Notes               |
| ----------------------------------- | ----------------------------------------------------------------- | ------------------- |
| **Application cache**               | ✅ (this document)                                                | key prefix `cache:` |
| **BullMQ queues**                   | [0014](./0014-event-architecture.md)                              | BullMQ-managed keys |
| **Dynamic feature flags**           | [0016](./0016-feature-flags.md)                                   | key prefix `flag:`  |
| **Rate limiting**                   | [0010](./0010-security.md) / [0019](./0019-performance-budget.md) | key prefix `rl:`    |
| **Session/token state** (if chosen) | Sprint 2 auth design                                              | key prefix `sess:`  |

Only the **application cache** is specified below.

---

## 3. Key naming convention

A single, mandatory scheme so keys are predictable, greppable, and safely
invalidatable:

```
cache:<domain>:<entity>:<identifier>[:<variant>]:v<schemaVersion>
```

- `cache:` — the application-cache root (distinguishes from `bull:`/`flag:`/`rl:`).
- `<domain>` — owning module (`reco`, `wardrobe`, `context`, `memory`).
- `<entity>` — the cached concept (`recommendation`, `items`, `weather`).
- `<identifier>` — usually `userId`; user-scoped by default (so erasure can purge
  by `userId` prefix scan).
- `<variant>` — optional discriminator (e.g. `date`, `lat_lon` bucket).
- `v<schemaVersion>` — bump to invalidate _all_ entries when the cached shape
  changes (a deploy-time mass-invalidation lever; see [0020](./0020-release-strategy.md)).

Examples: `cache:reco:recommendation:usr_123:2026-07-11:v1`,
`cache:context:weather:geo_51.5_-0.1:v1`, `cache:wardrobe:items:usr_123:v1`.

---

## 4. Cache boundaries (what we cache, and why)

### 4.1 Recommendation cache — `reco`

- **What:** the assembled `Recommendation` / render-ready blocks for a user+date.
- **Why:** `prepare_my_day` is the most expensive path (context assembly + paid AI
  - ranking). Re-opening the app the same day must not re-run it.
- **Key:** `cache:reco:recommendation:<userId>:<date>:v1`.
- **TTL:** end-of-day for that user's timezone (a recommendation is inherently
  day-scoped); hard cap 24h.
- **Invalidation:** on `FeedbackReceived` / `MemoryUpdated` for that user
  (tomorrow's answer must reflect new learning), on wardrobe change that affects
  today, and on explicit user "refresh."
- **Owner:** Recommendations. Note: ADR [0003](./adr/0003-hybrid-intent-api.md)
  says `POST /agent` "does not map to HTTP caching" (responses are personal,
  time-bound) — so caching is **application-level and user-scoped in Redis**, not
  HTTP/CDN caching. This doc is consistent with that ADR.

### 4.2 Wardrobe cache — `wardrobe`

- **What:** a user's wardrobe item list / summary used by orchestration.
- **Why:** read on every recommendation; changes rarely relative to reads.
- **Key:** `cache:wardrobe:items:<userId>:v1`.
- **TTL:** hours (safety net); primarily event-invalidated.
- **Invalidation:** on `WardrobeUpdated` ([0014](./0014-event-architecture.md)).
- **Owner:** Wardrobe.

### 4.3 Weather cache — `context`

- **What:** external weather provider responses.
- **Why:** weather is identical for many users in the same area within a short
  window; the external API is rate-limited and costs money/latency.
- **Key:** `cache:context:weather:<geoBucket>:v1` (bucketed lat/lon, **not**
  per-user — this is shared, non-personal data, so it's the one namespace not
  keyed by `userId`).
- **TTL:** short — 15–30 min (weather is time-sensitive).
- **Invalidation:** TTL-only (no write path invalidates external weather).
- **Owner:** Context.

### 4.4 Persona Memory / Style Profile cache — `memory`

- **What:** the derived `StyleProfile` (and hot `PersonaMemory` reads) used in
  ranking.
- **Why:** recomputation is expensive; read on every recommendation.
- **Key:** `cache:memory:style_profile:<userId>:v1`.
- **TTL:** long (days) — it changes only when learning recomputes.
- **Invalidation:** on `MemoryUpdated` (`style_recomputed`)
  ([0014](./0014-event-architecture.md)).
- **Owner:** Memory.

### What we do **not** cache

- **Auth/session validity** as a positive cache in a way that defeats revocation —
  revocation must be honoured promptly ([0010](./0010-security.md)); any session
  cache respects short TTL + explicit revocation.
- **Image bytes** — those live in R2 and are served via signed URLs, not proxied
  or cached by us ([0010](./0010-security.md)).
- **Anything whose staleness would mislead the user about their own data** without
  a clear TTL/invalidation story.

---

## 5. Patterns

- **Read-through (cache-aside):** the default. On read: try cache → on miss, load
  from source → populate cache → return. Simple, predictable, fail-open.
- **Write/event invalidation:** on a write or a domain event, **delete** (not
  update) the affected keys; the next read repopulates. Deleting is safer than
  writing-through for derived/composite values.
- **Negative caching:** used sparingly and with short TTL (e.g. "no events today")
  to avoid hammering a source for a known-empty result.
- **Stampede protection:** for expensive keys (recommendation, style profile), a
  short-lived lock or "single-flight" so a cold key doesn't trigger N concurrent
  recomputations. Especially important around the morning nudge burst.
- **No dogpile on AI:** an in-flight `prepare_my_day` for a user+date coalesces;
  concurrent requests await the same computation rather than each paying for AI.

---

## 6. Invalidation & erasure

- **Correctness order:** on a write, update Postgres first (source of truth),
  then invalidate the cache. A crash between the two leaves a stale entry that
  TTL will clear — acceptable because reads are fail-safe.
- **Erasure** ([0010](./0010-security.md), [0014](./0014-event-architecture.md)):
  the hard-delete job must purge all `cache:*:<userId>:*` entries as part of the
  cascade. User-scoped key prefixes make this a bounded scan; the erasure job's
  idempotency covers repeat runs.
- **Schema change:** bump `v<n>` in the key template to abandon all old entries
  atomically at deploy — no manual flush needed.

---

## 7. Future: distributed caching considerations

- **Single managed Redis** is sufficient for the MVP and early beta.
- When scale demands it: Redis **cluster**/replicas (read replicas for hot
  read-through keys), or a client-side/L1 in-process cache in front of Redis (L2)
  for the very hottest small values — added only when metrics justify it, behind
  the same cache interface.
- **Consistency:** Persona's caches are user-scoped and event-invalidated, so
  eventual consistency across replicas is acceptable; nothing here needs strong
  cross-node cache consistency.
- **Cache interface** stays vendor-neutral (`ICache`) so a different backend is a
  config change ([0001](./0001-foundation.md) "everything replaceable").

---

## 8. Explicit non-deliverables (M0)

- No Redis client, no `ICache`, no keys, no read/write paths.
- No stampede protection, no invalidation hooks.
- Redis exists in local infra and `REDIS_URL` is validated — that is the whole
  M0 footprint.

The first application cache (weather or recommendation) lands with the first
expensive read path (Sprint 3+) and references this document.

---

## Related documents

- [0014 — Event Architecture](./0014-event-architecture.md) · events that drive invalidation
- [0016 — Feature Flags](./0016-feature-flags.md) · Redis-backed dynamic flags (`flag:`)
- [0017 — Error Handling](./0017-error-handling.md) · fail-open on cache errors
- [0019 — Performance Budget](./0019-performance-budget.md) · the latency/cost budgets caching protects
- [0010 — Security](./0010-security.md) · cache erasure, no bytes, revocation
- ADR [0003](./adr/0003-hybrid-intent-api.md) · why `/agent` isn't HTTP-cacheable
