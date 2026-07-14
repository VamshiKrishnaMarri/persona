# 0020 — Release Strategy

Status: Living document · Milestone: M0 (Engineering Foundation)

**Process and conventions.** This document defines how Persona goes from a merged
commit to running software — branch model, versioning, release/rollback/hotfix
flow, and the beta→production path — for **two very different artefacts**: a
continuously-deployed **backend** (Railway) and a **mobile app** shipped through
app stores. Their release cadences are fundamentally different, and conflating
them is the classic mistake this doc prevents.

It builds on decisions already locked: **Conventional Commits** and the "never
change architecture silently" rule ([0012](./0012-development.md),
[0013](./0013-rfcs.md)), **GitHub Actions** CI/CD and **Railway** hosting
([0003](./0003-architecture.md)), and the roadmap's sprint cadence
([0011](./0011-roadmap.md)).

---

## 1. Two artefacts, two clocks

|                      | Backend (`apps/api` + workers)                  | Mobile (`apps/mobile`)                                              |
| -------------------- | ----------------------------------------------- | ------------------------------------------------------------------- |
| Ships via            | Railway (containers)                            | App Store / Play Store (+ Expo OTA for JS-only)                     |
| Cadence              | Continuous (per merge to `main`, gated)         | Batched (store review latency)                                      |
| Rollback             | Redeploy previous image (seconds–minutes)       | Cannot un-ship; roll **forward**, phased rollout + OTA for JS fixes |
| Compatibility burden | Must support **older app versions in the wild** | Assumes API is forward-compatible                                   |

**Consequence (a hard rule):** the **API contract is backward-compatible by
default**. Old app versions keep working; the hybrid API's stability guarantees
support this — new reasoning is a **new intent name**, response **blocks are
versioned with the intent**, and **error codes are additive/never repurposed**
(ADR [0003](./adr/0003-hybrid-intent-api.md), [0009](./0009-api.md)). A breaking
API change requires a version bump and a deprecation window, recorded via RFC.

---

## 2. Branch strategy — trunk-based

- **`main` is always releasable.** It builds, lints, typechecks, tests, and is
  deployable at every commit ([0012](./0012-development.md)).
- **Short-lived feature branches** off `main` (`feat/api-prepare-my-day`,
  `fix/mobile-safe-area`), merged via PR — small and reviewable
  ([0001](./0001-foundation.md) principle 10). No long-lived divergent branches.
- **Incomplete work merges dark** behind a feature flag ([0016](./0016-feature-flags.md)),
  not on a branch that rots.
- **Merge method:** squash-merge, so `main` history is one Conventional Commit per
  PR (clean changelog input, easy revert).
- **Protection (repo settings, not in-repo):** `main` requires green CI +
  CODEOWNER review; direct pushes disallowed. _(The [M1 review](./reviews/0001-m1-architecture-review.md)
  flags that this must actually be configured in GitHub settings — the repo can't
  assert it.)_
- **Release branches** (`release/x.y`) are introduced **only if** a mobile version
  needs stabilisation/hotfixes while `main` moves on. Not needed for the
  continuously-deployed backend.

---

## 3. Versioning — SemVer, per artefact

Semantic Versioning ([SemVer 2.0.0](https://semver.org)) — but the two artefacts
version **independently** (they already both sit at `0.0.0`):

- **MAJOR** — breaking API contract or a user-visible breaking app change.
- **MINOR** — backward-compatible capability (a new sprint's feature).
- **PATCH** — backward-compatible fix.
- **Pre-1.0:** during MVP build-out we stay `0.x`; each shipped sprint bumps the
  **minor** (`0.1`, `0.2`, …). **`1.0.0` = public beta readiness** — the whole
  MVP flow is live and within budget ([0011](./0011-roadmap.md) S9).

**Version sourcing:** derived from Conventional Commit types (`feat` → minor,
`fix` → patch, `!`/`BREAKING CHANGE` → major). This makes automated releases
possible (§4). The API surfaces its version at `/api/health`
(`{ version: 'v1' }` is the **API contract** version; the deploy/build version is
separate and attached to logs/Sentry, [0015](./0015-observability.md)).

> `v1` (API contract version, in `@persona/config`) and the SemVer **release**
> version are different axes: the contract version changes rarely and
> deliberately; the release version changes every deploy.

---

## 4. Release process

### Backend (continuous)

```
merge to main → CI (format, lint, typecheck, build, TEST) → tag/version
   → build image (multi-stage) → deploy to Railway → run migrations
   → readiness probe green → traffic → watch dashboards (0015)
```

- **Migrations** (Prisma) run as a gated deploy step and are **backward-compatible
  by default** (expand-then-contract: add columns/tables first, deploy code, drop
  later) so a rolling deploy never breaks the running version.
- **Automated changelog/version:** a release step derives the version and updates
  `CHANGELOG.md` from Conventional Commits (Keep-a-Changelog format is already in
  place).
- **Environments:** `preview` (per-PR / branch), `staging` (mirrors prod, seeded),
  `production`. A change reaches production only after staging is green.

### Mobile (batched)

- **JS-only changes** (no native module change): shipped via **Expo OTA update**
  to the matching runtime version — near-instant, no store review.
- **Native changes** (new native dep, SDK bump): a full store build + submission;
  **phased rollout** (e.g. 10% → 50% → 100%) with crash/adoption monitoring.
- **Runtime-version discipline:** OTA updates only apply to a compatible native
  runtime; a native change means a new binary, never an OTA that mismatches.

---

## 5. Rollback & hotfix

| Scenario                      | Backend                                                                                                            | Mobile                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| Bad deploy                    | Redeploy previous image (Railway); kill-switch flags off the offending subsystem ([0016](./0016-feature-flags.md)) | Halt phased rollout; OTA-revert JS; kill-switch server-side |
| Bad migration                 | Forward-fix migration (expand/contract makes most reversible); restore from Neon PITR only as last resort          | n/a                                                         |
| Broken feature (not a deploy) | Toggle its feature flag OFF — no redeploy                                                                          | Toggle server flag OFF; the dark path hides                 |
| Security incident             | Rotate secrets, kill-switch, patch → follow [SECURITY.md](../SECURITY.md)                                          | same + expedited store review                               |

- **Hotfix flow:** branch from the released tag (`hotfix/x.y.z`), minimal fix,
  fast-tracked PR through the **same gates** (never skip CI), deploy, then
  forward-merge into `main`.
- **Kill-switch first:** for anything behind a flag (notably AI-cost-bearing
  paths), flipping the flag is the first, fastest mitigation — faster than a
  redeploy.

---

## 6. Beta & production rollout

Aligned to the roadmap ([0011](./0011-roadmap.md)):

1. **Internal (dogfood)** — the team; all flags visible internally; heavy logging.
2. **Closed beta** — invited cohort (TestFlight / Play internal testing); backlog
   flags OFF; watch budgets ([0019](./0019-performance-budget.md)) and AI cost.
3. **Open beta (`1.0.0`)** — the full MVP flow, public; staged rollout; SLOs
   enforced; incident process live.
4. **GA** — steady-state; feature flags used for continuous delivery of post-MVP
   surfaces (each promoted via RFC).

**Readiness gates to advance a stage** (checklist, tracked in milestone reviews):
green CI incl. tests · budgets met · error rate within SLO · Sentry clean of P1s ·
security checklist ([0010](./0010-security.md)) satisfied · rollback rehearsed.

---

## 7. What must change before this is real

This process assumes capabilities the M1 foundation does **not** yet have — called
out here and tracked in the [M1 review](./reviews/0001-m1-architecture-review.md)
(all **recommendations**, not done in this pass):

- **CI has no test step** — releasing on "green CI" is only meaningful once tests
  gate merges.
- **No staging/preview environments** wired to Railway yet.
- **No automated version/changelog release** job.
- **No feature-flag system** ([0016](./0016-feature-flags.md)) for kill-switches.
- **Branch protection** must be configured in GitHub settings.

---

## 8. Explicit non-deliverables (M0)

- No release automation, no environments beyond local, no OTA channel config.
- Both artefacts sit at `0.0.0`; nothing is released.
- This is the **process** the project adopts as those capabilities land (from
  Sprint 2).

---

## Related documents

- [0012 — Development](./0012-development.md) · commits, PR flow, local gates
- [0013 — RFCs](./0013-rfcs.md) · breaking changes require a recorded decision
- [0016 — Feature Flags](./0016-feature-flags.md) · deploy-vs-release, kill-switches
- [0019 — Performance Budget](./0019-performance-budget.md) · readiness SLOs
- ADR [0003](./adr/0003-hybrid-intent-api.md) · why the API stays backward-compatible
- [CHANGELOG.md](../CHANGELOG.md) · the release record
