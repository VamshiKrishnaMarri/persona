# ADR 0005 — Add Session and Consent entities to the data model

Status: Accepted
Date: 2026-07-11
Deciders: Founding engineering team

## Context

The M1 review ([reviews/0001](../reviews/0001-m1-architecture-review.md), findings
S1–S3) found that several security/privacy commitments in
[0010 — Security](../0010-security.md) have **no data model behind them**:

- **Token revocation.** [0010](../0010-security.md) promises "short-lived tokens
  with refresh + revocation." Revocation of a still-valid access token requires
  **server-side session state** — a stateless JWT alone cannot be revoked before
  expiry. The documented 14-entity design ([0004](../0004-database.md)) has no
  `Session`/`RefreshToken` entity.
- **Consent ledger.** [0010](../0010-security.md) promises consent for camera,
  photos, location, and calendar that is "recorded and honored," and
  [0021](../0021-persona-domain-model.md) formalises a `Consent Grant` concept.
  The first user journey (register → **onboarding**) captures consent on day one,
  yet no `Consent` entity exists.

These are not future features — the **very first slice (Auth + Users, Sprint 2)**
needs sessions to log a user in and revoke on logout, and onboarding needs to
record consent. Deferring them would mean shipping auth without revocation and
onboarding without a consent record, then migrating auth tables on live user data
later. That is exactly the rework the "design before code" principle exists to
avoid.

A third concept — an **audit / erasure-proof store** (S3) — is also promised
([0004](../0004-database.md), [0010](../0010-security.md)) but is **not** needed
for the first journey and is deferred (see Consequences).

## Decision

**We will extend the documented data model with two new entities — `Session` and
`Consent` — landing in Sprint 2 with the Auth + Users slice.** They follow every
persistence convention in [0004](../0004-database.md) (UUID PKs, audit timestamps,
soft delete, explicit indexes, snake_case `@@map`).

**`Session`** — owned by the **Auth** module. Server-side record backing
short-lived access tokens + refresh, enabling revocation.

- `userId` (FK), `refreshTokenHash` (never the raw token), `userAgent?`,
  `ip?`, `expiresAt`, `revokedAt?`, `lastUsedAt?`.
- Indexes: `userId`, `expiresAt`, `deletedAt`. Revocation = set `revokedAt`;
  validation rejects revoked/expired sessions.
- Only Auth reads/writes it; other modules consume auth state via the Auth
  service/guard, never this table ([0006](../0006-backend.md)).

**`Consent`** — owned by the **Users** module. Append-mostly ledger of consent
grants and revocations.

- `userId` (FK), `scope` (enum: `camera` | `photos` | `location` | `calendar` |
  `analytics`), `granted` (bool), `grantedAt`, `revokedAt?`, `source`
  (e.g. `onboarding`, `settings`).
- Indexes: `userId`, `scope`, `deletedAt`. The current state of a scope is the
  latest row; history is preserved for auditability.

Both are added to [0004](../0004-database.md)'s ER design (bringing it to **16
entities + the `OutfitItem` join**) and to the domain vocabulary in
[0021](../0021-persona-domain-model.md) (promoting `Session` and `Consent Grant`
from `proposed` to `MVP`).

## Consequences

**Easier**

- Auth ships in Sprint 2 with real revocation and refresh, matching
  [0010](../0010-security.md) instead of contradicting it.
- Onboarding records consent from the first user, satisfying the GDPR-style
  "recorded and honored" promise and giving erasure a consent trail.
- No auth-table migration on live user data later.

**Harder / obligations**

- Two more models to implement, test, and include in the GDPR hard-delete cascade
  and cache-purge ([0014](../0014-event-architecture.md),
  [0018](../0018-caching-strategy.md)).
- The exact token format, lifetimes, and refresh-rotation flow are specified in
  the Sprint 2 auth design (this ADR fixes the **entities**, not the crypto).
- Session validation adds a DB/cache lookup to authenticated requests; mitigated
  by a short-TTL session cache that still honours revocation
  ([0018](../0018-caching-strategy.md)).

**Deferred (not this ADR): the audit / erasure-proof store (S3).** It is not on
the first journey's critical path. It remains an open item in
[0021](../0021-persona-domain-model.md#open-modelling-questions) and will get its
own ADR before the erasure worker is implemented. A retention-window **policy**
(the numbers [0004](../0004-database.md)/[0010](../0010-security.md) defer) is
still owed and tracked as review risk R2.

**Rejected: stateless-JWT-only auth (no `Session`).** Simpler and one fewer table,
but it cannot revoke a token before expiry — directly violating
[0010](../0010-security.md). Rejected for a product handling personal data.
