# 0019 — Performance Budget

Status: Living document · Milestone: M0 (Engineering Foundation)

**Engineering targets, not implementation.** M0 has no product paths to measure;
this document sets the **budgets** those paths will be held to, so performance is
a designed-for requirement rather than something discovered in beta. A budget is
a number a change is not allowed to blow without a conscious, recorded decision.

These budgets are the SLOs that the metrics in [0015 — Observability](./0015-observability.md)
are measured against, and the reason the caching in
[0018](./0018-caching-strategy.md) exists. When a budget and a feature conflict,
that is a product/architecture conversation ([0013](./0013-rfcs.md)), not a silent
regression.

---

## 1. How to read a budget

- **Target** = the number we design for (the p50 / typical case).
- **Ceiling** = the number we alert on / block releases over (usually p95).
- **Measured at** = where the number is taken, so it's unambiguous.
- Budgets are **living**: revisited each milestone review and tuned with real
  data. A number here is a starting contract, chosen against the "premium,
  minimal, fast" product bar ([0002](./0002-product.md), [0008](./0008-design-system.md)).
- **The AI call is special.** `prepare_my_day` includes a paid, external,
  variable-latency AI call. We budget the parts we control tightly and the AI part
  realistically, and we lean on **caching** and **async pre-generation** so the
  user rarely waits for a cold AI call.

---

## 2. Backend / API budgets

| Path                                                 | Target (p50) | Ceiling (p95) | Measured at            |
| ---------------------------------------------------- | ------------ | ------------- | ---------------------- |
| `GET /api/health`                                    | < 10 ms      | < 50 ms       | server                 |
| REST CRUD (e.g. `/users`, `/media` signed-URL issue) | < 100 ms     | < 300 ms      | server, excl. network  |
| `POST /agent` `prepare_my_day` — **cache hit**       | < 150 ms     | < 400 ms      | server                 |
| `POST /agent` `prepare_my_day` — **cold (AI call)**  | < 3 s        | < 6 s         | server, incl. provider |
| DB query (single, indexed)                           | < 15 ms      | < 50 ms       | Prisma middleware      |
| DB transaction (write path)                          | < 50 ms      | < 150 ms      | Prisma middleware      |
| Signed-URL generation                                | < 50 ms      | < 150 ms      | server                 |

Notes:

- **Cold `prepare_my_day`** is dominated by the provider; the ceiling assumes
  gateway fallback may fire once ([0007](./0007-ai.md)). Anything Persona controls
  (context assembly, ranking, block composition, DB) must fit in **< 500 ms** of
  that budget; the rest is provider time.
- Where possible the morning recommendation is **pre-generated** ahead of the
  nudge ([0014](./0014-event-architecture.md)), so the user's first open is a
  cache hit, not a cold call.
- Every non-trivial query is index-backed ([0004](./0004-database.md)); an
  unindexed filtered query is a budget bug.

---

## 3. Cold start & availability

| Metric                                  | Target | Ceiling | Notes                                                                                                                       |
| --------------------------------------- | ------ | ------- | --------------------------------------------------------------------------------------------------------------------------- |
| API cold start (container boot → ready) | < 3 s  | < 8 s   | Lazy Prisma connect keeps boot fast ([0004](./0004-database.md)); readiness gates traffic ([0015](./0015-observability.md)) |
| Worker cold start                       | < 5 s  | < 10 s  | separate entrypoint ([0014](./0014-event-architecture.md))                                                                  |
| API availability (beta SLO)             | 99.5%  | —       | monthly, excludes planned maintenance                                                                                       |

---

## 4. Mobile app budgets

| Metric                                               | Target   | Ceiling  | Measured at                                    |
| ---------------------------------------------------- | -------- | -------- | ---------------------------------------------- |
| App launch (cold, to interactive)                    | < 2 s    | < 3.5 s  | mid-tier device                                |
| App launch (warm)                                    | < 800 ms | < 1.5 s  | mid-tier device                                |
| Screen transition                                    | < 100 ms | < 250 ms | navigation                                     |
| Time to first recommendation shown (warm, cache hit) | < 1 s    | < 2 s    | app open → blocks rendered                     |
| Frame rate during interaction                        | 60 fps   | ≥ 55 fps | RN new architecture ([0005](./0005-mobile.md)) |
| Interaction input latency                            | < 100 ms | < 200 ms | tap → visual response                          |

The **thin client** ([0005](./0005-mobile.md)) is what makes these achievable:
the device renders server-composed blocks, it does not compute recommendations.

---

## 5. Bundle & footprint

| Metric                                           | Target   | Ceiling  | Notes                                               |
| ------------------------------------------------ | -------- | -------- | --------------------------------------------------- |
| Mobile JS bundle (per platform, Hermes bytecode) | < 4 MB   | < 6 MB   | current build ≈ 3.46–3.47 MB — within budget        |
| App install size (added by our code/assets)      | minimise | —        | audit assets before beta                            |
| API image (Docker)                               | < 300 MB | < 500 MB | multi-stage prune build ([0006](./0006-backend.md)) |
| API memory (steady state, per instance)          | < 256 MB | < 512 MB | Node heap + overhead                                |
| Worker memory (per instance)                     | < 256 MB | < 512 MB | per queue                                           |

The mobile bundle number is tracked because NativeWind + navigation + query add
weight; every new mobile dependency (which requires an ADR, [0005](./0005-mobile.md))
is also a bundle-budget decision.

---

## 6. Media & AI budgets

| Path                                         | Target            | Ceiling        | Notes                                                                                   |
| -------------------------------------------- | ----------------- | -------------- | --------------------------------------------------------------------------------------- |
| Image upload (client → R2, typical photo)    | < 3 s             | < 8 s          | direct to R2, not via API ([0010](./0010-security.md)); depends on network              |
| Vision detection job (per image, end-to-end) | < 8 s             | < 20 s         | async ([0014](./0014-event-architecture.md)); user not blocked                          |
| AI text (rationale) latency                  | < 2 s             | < 5 s          | via gateway; part of cold `prepare_my_day`                                              |
| AI cost per recommendation                   | tracked, budgeted | alert on spike | gateway is the cost choke point ([0007](./0007-ai.md), [0015](./0015-observability.md)) |

**Cost is a first-class budget.** Per-recommendation and per-user-per-day AI spend
are tracked; a regression in tokens/call is treated like a latency regression.
Caching ([0018](./0018-caching-strategy.md)) and de-duplication (single-flight on
`prepare_my_day`) are the primary cost controls; rate limiting on `POST /agent`
([0010](./0010-security.md)) is the backstop against abuse-driven spend.

---

## 7. Battery & offline

| Metric                       | Target                    | Notes                                                                                |
| ---------------------------- | ------------------------- | ------------------------------------------------------------------------------------ |
| Background battery use       | negligible                | MVP does little background work; morning nudge is a push, not polling                |
| Location use                 | on-demand only            | no continuous tracking; consent-gated ([0010](./0010-security.md))                   |
| Offline: last recommendation | viewable offline          | TanStack Query cache ([0005](./0005-mobile.md)) — offline-_ready_, not offline-first |
| Offline: writes              | queued or clearly blocked | mutations structured for later retry; no silent data loss                            |

Full offline sync is backlog ([0005](./0005-mobile.md)); the budget here is only
that the app degrades gracefully and never lies about sync state.

---

## 8. Database budgets

| Metric                      | Target                          | Ceiling              | Notes                                               |
| --------------------------- | ------------------------------- | -------------------- | --------------------------------------------------- |
| Connection pool utilisation | < 60%                           | < 85%                | alert before exhaustion                             |
| Slow query threshold        | log > 100 ms                    | investigate > 300 ms | Prisma middleware ([0015](./0015-observability.md)) |
| N+1 queries                 | zero on hot paths               | —                    | reviewed; use explicit includes/batching            |
| Index coverage              | 100% of filtered/joined columns | —                    | mandated by [0004](./0004-database.md)              |

---

## 9. Enforcement

- **Observed continuously:** budgets are dashboards + alerts
  ([0015](./0015-observability.md)); a p95 over ceiling pages.
- **Guarded pre-merge (progressively):** bundle-size check and a basic API
  latency smoke test become CI gates as the paths exist
  ([0020](./0020-release-strategy.md)). _(Not in M0 CI, which runs
  format/lint/typecheck/build only.)_
- **Reviewed per milestone:** each `docs/reviews/NNNN-*` updates these numbers
  with real data and records any budget that was consciously relaxed (with the
  reason).
- **A blown budget is a bug**, triaged like a correctness bug — not "we'll
  optimise later" by default.

---

## 10. Explicit non-deliverables (M0)

- No performance tests, no load tests, no CI performance gates.
- No dashboards/alerts (they arrive with observability wiring,
  [0015](./0015-observability.md)).
- These numbers are **targets to design against**, validated from Sprint 2 onward.

---

## Related documents

- [0015 — Observability](./0015-observability.md) · how these are measured/alerted
- [0018 — Caching](./0018-caching-strategy.md) · the main latency/cost lever
- [0007 — AI](./0007-ai.md) · AI latency & cost, the dominant variable
- [0005 — Mobile](./0005-mobile.md) · thin client, offline posture, bundle
- [0004 — Database](./0004-database.md) · indexing mandate behind query budgets
- [0020 — Release Strategy](./0020-release-strategy.md) · progressive CI gates
