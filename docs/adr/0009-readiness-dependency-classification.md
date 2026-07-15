# ADR 0009 — Readiness classifies dependencies as critical vs optional

Status: Accepted
Date: 2026-07-15
Deciders: Founding engineering team

## Context

`/api/ready` (docs/0015-observability.md §5) initially failed with `503` if
**either** Postgres **or** Redis was unreachable. But readiness is meant to gate
traffic on whether the process can actually serve — and today **no request path
uses Redis** (the auth journey was verified end-to-end against Postgres alone;
caching, queues, and rate-limit storage are not yet load-bearing). Failing
readiness on Redis therefore reports "not ready" when the service is, in fact,
able to serve — a false negative that would (in production) withhold healthy
traffic.

The fix must not overcorrect: Redis **will** become load-bearing (caching,
BullMQ, rate-limit storage), so its status must stay **visible**, and promoting
it to a hard requirement must be a one-line, obvious change.

## Decision

**Readiness classifies each dependency as `critical` or `optional`.**

- **Critical** (currently: **Postgres**) — if down, readiness is `unavailable`
  and returns **`503`**. These are dependencies without which the service cannot
  serve its current features.
- **Optional** (currently: **Redis**) — always **probed and reported**, but a
  failure yields status `degraded` with **`200`** (still ready), never a `503`.
  An optional dependency is promoted to `critical` when a shipped feature depends
  on it (caching/queues/rate-limit storage) — a one-line flag change, tracked as
  debt (TECH_DEBT P1-1 area).

The response distinguishes the two classes explicitly:

```jsonc
{
  "status": "healthy" | "degraded" | "unavailable",
  "dependencies": {
    "critical": { "postgres": "up" },
    "optional": { "redis": "down" }
  }
}
```

- `healthy` — all critical + optional up (`200`).
- `degraded` — all critical up, an optional down (`200`).
- `unavailable` — a critical down (`503`).

The classification is a **generic** property of each dependency check
(`{ name, critical, probe }`) — **no feature-specific logic**. `/api/health`
(liveness, dependency-free) is unchanged.

## Consequences

**Easier**

- Readiness reflects the **real** production posture, not speculative future
  dependencies — no false "not ready" while Redis is unused.
- Orchestrators/LBs route to a service that can serve; ops still see Redis
  degradation via the `optional` block.
- Promoting Redis (or adding a new dependency) is a single declarative entry.

**Harder / obligations**

- **Redis must be reclassified `critical`** the moment a request-path feature
  depends on it (caching/queues). Tracked in [TECH_DEBT.md](../TECH_DEBT.md); a
  reviewer must catch it when that code lands.
- Consumers of `/api/ready` must read `status`/HTTP code, not merely "is redis
  up" — the response contract changed (documented in 0015).

**Rejected: keep Redis critical.** Simpler, but produces false negatives now and
contradicts "readiness verifies the _load-bearing_ dependencies" (0015).
**Rejected: drop the Redis check entirely.** Loses valuable operational
visibility and makes the eventual promotion silent.
