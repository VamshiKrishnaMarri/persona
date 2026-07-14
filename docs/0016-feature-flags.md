# 0016 — Feature Flags

Status: Living document · Milestone: M0 (Engineering Foundation)

**Architecture only. No implementation in M0.** This document designs how Persona
will gate functionality so that unfinished, experimental, or backlog capabilities
can live in the codebase — documented and even partially built — **without being
reachable in production**, and without `if (env === 'dev')` scattered everywhere.

Feature flags are the mechanism that lets the roadmap's discipline hold in code:
the nine backlog surfaces ([0002](./0002-product.md), [0011](./0011-roadmap.md))
are _documented, not implemented_ — and when they begin to be built, a flag keeps
them dark until they're ready.

This must not become a way to smuggle in architecture. **A flag hides a
capability; it never changes a boundary, a dependency, or a principle** — those
still require an RFC/ADR ([0013](./0013-rfcs.md)).

---

## 1. Why flags (and why not just branches)

- **Trunk-based friendliness** ([0020](./0020-release-strategy.md)): merge small,
  incomplete work behind an off flag rather than holding long-lived branches.
- **Decouple deploy from release:** ship code dark, turn it on later (and off
  instantly if it misbehaves) — no redeploy to disable.
- **Staged rollout:** internal → beta cohort → percentage → everyone.
- **Kill switch:** disable a costly or broken capability (especially anything
  calling paid AI) in seconds.
- **Honest MVP:** the one MVP question stays the only thing users can reach, even
  as backlog code accumulates.

---

## 2. Flag taxonomy

Not all flags are the same; conflating them causes flag debt. Persona recognises
four kinds, each with a different lifetime and owner.

| Kind                         | Purpose                                   | Lifetime                           | Example                                       |
| ---------------------------- | ----------------------------------------- | ---------------------------------- | --------------------------------------------- |
| **Release**                  | Hide in-progress capability until done    | Temporary — **removed** when GA    | `virtual_try_on`                              |
| **Ops / kill-switch**        | Instantly disable a subsystem in prod     | Long-lived                         | `ai_gateway_enabled`, `notifications_enabled` |
| **Experiment**               | A/B or cohort test; tied to analytics     | Temporary — removed after decision | `rationale_tone_v2`                           |
| **Permission / entitlement** | Gate by plan/cohort (future monetisation) | Permanent                          | `tier_pro`                                    |

**Anti-flag-debt rule:** every _release_ and _experiment_ flag is created with a
removal owner and target sprint. A flag that outlives its purpose is tech debt and
is tracked in the milestone review.

---

## 3. Backlog capability flags (documented, all default OFF)

These map to the backlog surfaces. **None are implemented**; the flags are
reserved here so the vocabulary and default posture are fixed in advance.

| Flag key                 | Capability                   | Backlog surface | Related domain                                                     |
| ------------------------ | ---------------------------- | --------------- | ------------------------------------------------------------------ |
| `avatar`                 | Avatar / body visualisation  | Avatar          | `BodyProfile` ([0021](./0021-persona-domain-model.md))             |
| `virtual_try_on`         | Virtual Try-On               | Avatar          | `BodyProfile`, `WardrobeItem`                                      |
| `shopping_sync`          | Shopping / wishlist gap-fill | Shopping        | `ShoppingItem`                                                     |
| `persona_circles`        | Social / relationships       | Circles         | `Connection`                                                       |
| `travel`                 | Multi-day / trip planning    | Travel          | `Event`, future `plan_my_trip` intent                              |
| `packing_assistant`      | Trip packing lists           | Packing         | `travel` (depends-on)                                              |
| `fragrance_intelligence` | Scent recommendations        | Fragrance       | future intent                                                      |
| `daily_brief`            | Broader morning digest       | Daily Brief     | `DailyBriefGenerated` event ([0014](./0014-event-architecture.md)) |

Rules for these:

- **Default OFF in every environment**, including dev, unless a developer opts in
  locally. Production defaults are OFF until an RFC promotes the surface to a
  sprint.
- Turning one **ON is not sufficient** to ship it — the boundary/dependency work
  behind it still goes through RFC/ADR. The flag only controls _reachability_.
- Dependencies between flags are explicit (e.g. `packing_assistant` requires
  `travel`); the evaluator resolves them so an inconsistent combination can't be
  enabled.

---

## 4. Architecture

### Where a flag is evaluated

```
Client (mobile)                     API (NestJS)
─────────────                       ───────────
useFlag('daily_brief')  ──┐         FeatureFlagService.isEnabled(key, ctx)
  hides/show UI           │              │
                          │              ├─ Persona Core: skip a pipeline step
  GET /api/v1/flags ◀─────┘              ├─ Controllers: guard a route (@FeatureFlag)
  (bootstrap: which flags on for me)     └─ Workers: skip a queue/consumer
```

- **Server is the source of truth.** The client asks the API which flags are on
  for the current user (a bootstrap `GET /api/v1/flags`, cached via TanStack
  Query). The client **never** hard-codes flag state; it renders what the server
  authorises. This keeps the client thin ([0005](./0005-mobile.md)) and prevents
  users from unlocking dark features by tampering with the app.
- **`FeatureFlagService`** is a small provider behind an interface
  (`IFeatureFlagProvider`) — consistent with "everything replaceable"
  ([0001](./0001-foundation.md)). Business code depends on the interface, not a
  vendor.
- **Evaluation context** = `{ userId, environment, cohort?, appVersion? }`.
  Evaluation is pure and side-effect-free; the result may be memoised per request.

### Backing store — staged

| Stage | Provider                                                                                                                         | When                                                                 |
| ----- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 1     | **Config/env-driven** static flags via `@persona/config` (typed, validated at boot)                                              | first flags (Sprint 2–3) — no new dependency                         |
| 2     | **Redis-backed** dynamic flags (toggle without redeploy; TTL-cached)                                                             | when runtime toggling is needed ([0018](./0018-caching-strategy.md)) |
| 3     | **Managed provider** (PostHog feature flags — already in the stack — or equivalent) for percentage rollout, cohorts, experiments | pre-beta ([0011](./0011-roadmap.md) S9)                              |

Starting env-driven means **zero new dependencies** for the MVP; PostHog is
already a locked platform choice ([0003](./0003-architecture.md)) so experiments
have a natural home later. Each stage implements the same `IFeatureFlagProvider`.

### Definition shape

Flags are declared centrally (typed), never referenced by bare string literals
scattered in code:

```jsonc
{
  "key": "virtual_try_on",
  "kind": "release",
  "description": "Virtual try-on on the item screen",
  "defaultValue": false,
  "owner": "@persona/mobile",
  "removeBy": "sprint-when-GA", // required for release/experiment kinds
  "dependsOn": ["avatar"],
}
```

A typed registry (`@persona/config` or `@persona/shared`) exports flag keys as a
union type so `isEnabled('typo')` fails at compile time.

---

## 5. Governance

- **Adding a flag** is a normal small PR — but a **kill-switch** (ops flag on a
  subsystem) and any change that a flag exists to hide **at boundary level** still
  need the usual RFC/ADR. The flag itself is not a licence to change architecture
  silently ([0013](./0013-rfcs.md)).
- **Removing a flag** is scheduled work: when a release flag goes GA, a follow-up
  PR deletes the flag and the now-dead "off" path. Tracked per milestone review.
- **Auditability:** flag state changes in production are logged
  ([0015](./0015-observability.md)) with actor + timestamp.
- **Testing:** tests must cover **both** states of any flag guarding logic; CI
  runs with production defaults (backlog flags OFF) so dark code can't
  accidentally gate a passing build on being ON.

---

## 6. Explicit non-deliverables (M0)

- No `FeatureFlagService`, no `IFeatureFlagProvider`, no `/flags` endpoint.
- No flag registry, no Redis/PostHog flag wiring.
- The backlog flag keys in §3 are **reserved names**, not code.

The first (env-driven) flags land when the first hide-worthy work appears
(Sprint 2–3) and reference this document.

---

## Related documents

- [0002 — Product](./0002-product.md) · MVP scope and the backlog surfaces flags gate
- [0011 — Roadmap](./0011-roadmap.md) · when surfaces may be promoted
- [0005 — Mobile](./0005-mobile.md) · thin client renders server-authorised flags
- [0018 — Caching](./0018-caching-strategy.md) · Redis-backed dynamic flag store
- [0020 — Release Strategy](./0020-release-strategy.md) · deploy-vs-release, staged rollout
- [0013 — RFCs](./0013-rfcs.md) · a flag never substitutes for an architecture decision
