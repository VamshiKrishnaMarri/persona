# Validation 0004 — Beta Readiness Checklist (10-user private beta)

Status: **Gating checklist** · Phase: Product Validation · Date: 2026-07-17
Scope: what must be true before inviting **10 private-beta users**. Legend:
✅ ready · ⚠️ gap (do before beta) · ☐ decision/todo · 🔵 accepted-for-beta
(known limitation, fine at this scale). No product features are added here; this
enumerates gates and points at owners.

> Recommendation up front: **launch the beta manual-first** (Vision **off**). The
> production vision provider is pending the benchmark (ADR 0011, P1-10); the
> `stub` gateway returns placeholder data and must **not** face users. Enable
> Vision as a fast-follow once the benchmark selects a provider and a real adapter
> lands. All Vision items below are gated on that decision.

---

## 1. Access & rollout

| #   | Item                                                                  | Status           |
| --- | --------------------------------------------------------------------- | ---------------- |
| 1   | Invite mechanism for exactly 10 users (allow-list or invite codes)    | ☐ todo           |
| 2   | Environment separated from dev (own DB branch, secrets, keys)         | ⚠️ gap           |
| 3   | Kill switch: `VISION_ENABLED` flag + ability to disable features fast | ✅ (flag exists) |
| 4   | App distribution (TestFlight / internal Android track)                | ☐ todo           |

## 2. Security & privacy

| #   | Item                                                                        | Status                                  |
| --- | --------------------------------------------------------------------------- | --------------------------------------- |
| 5   | Secrets only in git-ignored env (no secrets committed)                      | ✅ verified                             |
| 6   | Auth: Argon2id + rotating refresh sessions                                  | ✅                                      |
| 7   | Consent captured at onboarding (`photos`, `camera`, `analytics`) + enforced | ⚠️ verify onboarding wires the ledger   |
| 8   | Rate limiting active (auth 10/min, global 100/min)                          | ✅ (in-memory, single instance 🔵 P1-1) |
| 9   | Upload constraints enforced server-side (size + content-type)               | ✅ (P1-4 closed)                        |
| 10  | Privacy policy + ToS for beta users                                         | ⚠️ gap (legal)                          |
| 11  | If Vision on: provider **DPA / no-training** guarantee for user photos      | ☐ gate (ADR 0010/0011)                  |

## 3. Reliability & data

| #   | Item                                                       | Status                                              |
| --- | ---------------------------------------------------------- | --------------------------------------------------- |
| 12  | Health + readiness probes green                            | ✅                                                  |
| 13  | Migrations applied + verified on the beta DB               | ✅ pattern proven (Neon)                            |
| 14  | Backups / PITR (7-day per RFC 0001) enabled on the beta DB | ⚠️ confirm on branch                                |
| 15  | Account deletion path (manual acceptable for 10 users)     | 🔵 RFC 0001 worker not built; manual process + PITR |
| 16  | Session cleanup / refresh-reuse detection                  | 🔵 P1-2/P1-3 accepted at beta scale                 |

## 4. Observability & analytics

| #   | Item                                                                                           | Status                                   |
| --- | ---------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 17  | Error monitoring (Sentry) configured — `SENTRY_DSN` set, PII scrubbed                          | ⚠️ gap (forward-referenced)              |
| 18  | Structured logs + correlation IDs                                                              | ✅                                       |
| 19  | Analytics events **wired** per [0002](./0002-wardrobe-analytics-events.md) + `POSTHOG_KEY` set | ⚠️ gap (events defined, wiring pending)  |
| 20  | Funnel dashboard for the success metrics                                                       | ⚠️ follows event wiring                  |
| 21  | Vision evaluation dashboard ([0003](./0003-vision-evaluation-dashboard.md))                    | ✅ template; online plane follows wiring |

## 5. Vision (only if enabled for beta)

| #   | Item                                                          | Status                           |
| --- | ------------------------------------------------------------- | -------------------------------- |
| 22  | Benchmark run; production provider **selected** (not `stub`)  | ☐ gate (ADR 0011 Phase 1)        |
| 23  | Real provider adapter behind `IAiGateway` + fallback          | ☐ (P1-10)                        |
| 24  | Durable queue (BullMQ) + Redis promoted to critical readiness | ☐ (P1-9/P1-10; in-process today) |
| 25  | Human verification required (no auto-apply)                   | ✅ enforced                      |
| 26  | Quality gate + graceful degrade to manual                     | ✅                               |

## 6. Product completeness (manual-first scope)

| #   | Item                                                           | Status                         |
| --- | -------------------------------------------------------------- | ------------------------------ |
| 27  | Onboarding flow complete (identity, preferences, consents)     | ⚠️ verify end-to-end on device |
| 28  | Wardrobe CRUD + filter/paginate, archive/favourite, image link | ✅ (Slice 3, verified vs Neon) |
| 29  | Empty states + error states for the two core flows             | ⚠️ verify                      |
| 30  | Copy is gender-inclusive throughout                            | ⚠️ review                      |

## 7. Support & feedback

| #   | Item                                                          | Status        |
| --- | ------------------------------------------------------------- | ------------- |
| 31  | In-app or email feedback channel for beta users               | ☐ todo        |
| 32  | Bug-report path (with build/version)                          | ☐ todo        |
| 33  | Usability study scheduled ([0001](./0001-usability-study.md)) | ✅ plan ready |

---

## Go / no-go summary

**Must-close before invites (⚠️):** environment separation (#2), consent wiring
verified (#7), privacy policy + ToS (#10), Sentry (#17), analytics wiring +
`POSTHOG_KEY` (#19), backups confirmed (#14), onboarding/empty/error states on
device (#27, #29), inclusive-copy review (#30), feedback + bug channels (#31–32).

**Decisions (☐):** invite mechanism + distribution (#1, #4); **Vision on or off
for beta** (#22–24, #11) — recommended **off** (manual-first) until the benchmark
selects a provider.

**Accepted at beta scale (🔵):** in-memory rate limiting, no session-cleanup job,
manual account deletion. Track as [TECH_DEBT](../TECH_DEBT.md) P1-1/2/3, P1-10.

This checklist is the exit gate for Product Validation. Beta launches when every
⚠️ is closed and the ☐ decisions are made.
