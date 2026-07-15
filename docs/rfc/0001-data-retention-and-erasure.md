# RFC 0001 — Data Retention, Export & Erasure Policy

Status: **Accepted** — 2026-07-15 (policy finalized; implementation scheduled, not yet built)
Date: 2026-07-15
Author: Founding engineering team
Resolves: **P0-2** (no concrete retention policy) · fills the retention windows
deferred by [0004-database](../0004-database.md) and [0010-security](../0010-security.md)

> This is a **policy proposal for review**. Numbers below are **proposed
> defaults** grounded in privacy-by-design and common SaaS practice; the specific
> windows are a product/legal decision and may be adjusted. Nothing is
> implemented until this RFC is Accepted; erasure/export mechanics then land in
> their scheduled sprints (BullMQ worker — [0014](../0014-event-architecture.md)).

## Summary

Defines, for every class of personal data Persona holds, **how long it is kept,
when and how it is deleted, and how a user exports or erases it** — with a
soft-delete → grace → hard-delete workflow, GDPR-style export (portability) and
erasure (right to be forgotten), and a tamper-evident erasure record.

## Motivation

[0004](../0004-database.md)/[0010](../0010-security.md) commit to "erasure within
the policy window" and "retention policy" but state no numbers — a real
compliance gap before onboarding real users (M1 review risk R2 / TECH_DEBT P0-2).
Persona handles sensitive personal data (photos, body profile, calendar/context),
so retention must be **deliberate, minimal, and honored**.

## Principles (privacy-by-design)

- **Data minimization** — collect/keep only what a feature needs; prefer not
  storing raw AI prompts/responses at all.
- **Storage limitation** — every category has a defined, enforced lifetime.
- **Purpose limitation** — data is used only for the purpose consented to
  (consent ledger, [0021](../0021-persona-domain-model.md)).
- **Erasability & portability** — the person can export and erase their data.
- **No PII in logs**; encryption in transit and at rest; per-user object
  namespaces ([0010](../0010-security.md)).

## Detailed design

### Retention schedule (proposed defaults)

| Data                                                      | Store                 | Retention while active                                                                                                                                   | On item/account deletion                                                                                                                                          |             In erasure scope?             |
| --------------------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------: |
| **User-uploaded images**                                  | Cloudflare R2         | Life of the wardrobe item / account                                                                                                                      | Purge R2 object **30 days** after the item or account is deleted (undo grace). **Orphaned uploads** (signed URL issued, never confirmed) purged after **7 days**. |                    ✅                     |
| **Processed AI metadata** (`WardrobeImage.detectionMeta`) | Postgres              | Life of the image/item                                                                                                                                   | Deleted with the image/item                                                                                                                                       |             ✅ (derived PII)              |
| **Wardrobe items**                                        | Postgres              | Life of account                                                                                                                                          | Soft-deleted immediately; hard-deleted with account erasure                                                                                                       |                    ✅                     |
| **AI prompts & responses**                                | —                     | **Not persisted by default** (ephemeral). Only non-content metadata is recorded (provider, capability, tokens, latency, hashes — [0007](../0007-ai.md)). | If ever retained for eval/debug (LangSmith, future), **≤30 days**, scrubbed or self-hosted, and in erasure scope.                                                 |             ✅ (if retained)              |
| **Operational logs**                                      | Log pipeline          | **30 days**, then deleted. No PII/secrets (redaction, [0015](../0015-observability.md)).                                                                 | n/a (no user PII)                                                                                                                                                 |                    n/a                    |
| **Error monitoring** (Sentry)                             | Sentry                | **90 days**, PII-scrubbed                                                                                                                                | n/a                                                                                                                                                               |                    n/a                    |
| **Security / audit logs**                                 | append-only store     | **12 months** (security/forensics), minimal PII (user id only)                                                                                           | Retained (legal basis: security)                                                                                                                                  | Erasure record kept as proof (no content) |
| **Authentication sessions**                               | Postgres (`sessions`) | Until refresh expiry (`JWT_REFRESH_TTL_DAYS` = 30) or revocation                                                                                         | Revoked immediately on logout/erasure; expired/revoked rows **pruned 30 days** after expiry (cleanup job)                                                         |                    ✅                     |
| **Consent ledger**                                        | Postgres (`consents`) | Life of account + retained as compliance record                                                                                                          | Anonymized/retained as proof of consent history                                                                                                                   |  Partial (proof retained, no other PII)   |

### Soft-delete vs. hard-delete

1. **Soft delete** (`deletedAt`) — immediate, user-facing. The row is excluded
   from every read path ([0004](../0004-database.md) query discipline). Reversible
   during the grace window.
2. **Hard delete** — physical removal, cascaded across all tables **and** R2, run
   by an idempotent BullMQ job ([0014](../0014-event-architecture.md)).

### Account deletion workflow

```
User requests deletion
      ↓  (immediate)
Soft-delete account · revoke all sessions · block sign-in
      ↓  (30-day grace / undo window — user may reactivate)
BullMQ hard-delete job:
  • cascade physical delete across all tables (incl. derived: StyleProfile,
    PersonaMemory, detectionMeta, providerMeta)
  • purge all R2 objects under wardrobe/<userId>/…
  • write a tamper-evident erasure record (userId + timestamp, NO content)
      ↓
Erasure complete — within 30 days of request (GDPR-aligned SLA)
```

### Data export (portability, GDPR Art. 20)

- On request, an async job assembles a **machine-readable export** (JSON:
  profile, wardrobe items, consents, recommendations/feedback; image manifest
  with per-object signed download links or a zip).
- Delivered via a **time-limited signed link (7-day expiry)**; the export
  artifact itself is purged after expiry.

### Data erasure (right to be forgotten, GDPR Art. 17)

- The hard-delete workflow above; **idempotent** and re-runnable to completion.
- Covers **derived** data (Style DNA, memories, detection/provider metadata).
- Third-party processors (future OpenRouter/LangSmith) must be configured to not
  retain content, or the integration is gated (ADR 0010 privacy gate).
- Produces the **erasure record** (proof erasure occurred, no retained content) —
  this is the audit store still open in [ADR 0005](../adr/0005-session-and-consent-entities.md) / TECH_DEBT P1-8.

## Alternatives considered

- **Do nothing / ad-hoc** — unacceptable for a personal-data product pre-beta.
- **Retain everything indefinitely** — maximizes future ML value but violates
  storage limitation and multiplies breach/erasure risk. Rejected.
- **Immediate hard-delete (no grace)** — simplest, but no undo and risky on
  accidental/compromised deletion requests. Rejected in favor of a 30-day grace.

## Risks

- **Jurisdictional variance** — windows differ by region; these defaults need a
  legal review before GA (flagged, not silently assumed).
- **Backups** — DB/point-in-time backups may retain erased rows beyond the window;
  needs a backup-expiry policy (out of scope here; noted as follow-up).
- **Third-party retention** — hosted AI/observability processors must honor
  erasure; tied to the ADR 0010 privacy gate.

## Rollout (when Accepted — not now)

1. **Policy accepted** → wire the concrete numbers into [0004](../0004-database.md)/[0010](../0010-security.md); close **P0-2**.
2. **Session cleanup job** (prune expired/revoked) — with the BullMQ seam (Sprint 3+; TECH_DEBT P1-3).
3. **Erasure worker + R2 purge + audit record** — BullMQ ([0014](../0014-event-architecture.md)); needs the audit store (ADR 0005 follow-up / P1-8).
4. **Export endpoint + job** — a later sprint (assign owner: Users module).
5. **Orphaned-upload sweeper** — housekeeping job (with Media).

None of the above is built until scheduled; this RFC only fixes **policy**.

## Resolved decisions (2026-07-15)

1. **Retention windows — accepted as proposed.** Account-deletion **grace = 30
   days**, with the **hard-delete firing at day 30** (so the GDPR 30-day erasure
   SLA is met); orphaned-upload sweep **7 days**; log tiers **30 / 90 / 365 days**
   (ops / Sentry / security); export links **7 days**.
2. **Backups / PITR = 7 days.** Backups are used only for whole-system disaster
   recovery, never selective restore of an erased person; erased data rolls off
   backups within 7 days.
3. **Regulatory baseline = GDPR / UK-GDPR.** Design to this strictest common
   standard now; market-specific deltas (CCPA/CPRA opt-outs, minors, other
   regions) are handled at launch via a compliance review, not built now.

Implementation (session-cleanup, erasure worker + R2 purge + audit record,
export endpoint, orphaned-upload sweeper) is scheduled per the Rollout section
above — **not built by accepting this policy**.
