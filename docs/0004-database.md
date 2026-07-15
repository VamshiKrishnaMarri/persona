# 0004 — Database

Status: Living document · Milestone: M0 (Engineering Foundation)

Persona's persistence layer is **PostgreSQL** accessed through **Prisma**. This
document defines the persistence conventions every model must follow, what M0
ships, and the full long-term entity-relationship design.

## What M0 ships

M0 ships a single Prisma model — `User` — whose only job is to **demonstrate the
conventions** below. No other tables exist yet. The full design in this document
lands model-by-model from Sprint 2 onward (see [0011](./0011-roadmap.md)).

```prisma
model User {
  id    String @id @default(uuid()) @db.Uuid
  email String @unique

  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  deletedAt DateTime?

  @@index([deletedAt])
  @@map("users")
}
```

The API connects to Postgres lazily (see `PrismaService` in
[0006](./0006-backend.md)); the app boots even when the database is unavailable,
which keeps M0 and local starts fast.

## Conventions

Every persisted model in Persona follows these rules. They are not optional —
they exist so that access control, auditing, GDPR erasure, and query performance
are uniform across the whole schema.

| Convention            | Rule                                                                                                                                            | Prisma expression                                                      |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| **UUID primary keys** | Every table's `id` is a v4 UUID, never an auto-increment integer. UUIDs are non-guessable, safe to expose, and merge-friendly.                  | `id String @id @default(uuid()) @db.Uuid`                              |
| **Audit timestamps**  | Every row records when it was created and last modified.                                                                                        | `createdAt DateTime @default(now())` · `updatedAt DateTime @updatedAt` |
| **Soft deletes**      | Rows are marked deleted, not physically removed, so history and referential integrity survive. `deletedAt IS NULL` means live.                  | `deletedAt DateTime?`                                                  |
| **Explicit indexes**  | Every column used in a filter or join (including `deletedAt` and foreign keys) has an explicit index. No implicit reliance on scan performance. | `@@index([...])`                                                       |
| **snake_case tables** | Model names are PascalCase in Prisma; physical table names are snake_case via `@@map`. Columns follow the same rule via `@map` where needed.    | `@@map("wardrobe_items")`                                              |

These conventions are mirrored (for the app layer) by the `BaseEntity`,
`Timestamped`, and `SoftDeletable` types in `@persona/types`
(`packages/types/src/common.ts`), so the TypeScript domain shape matches the
database shape.

### Soft delete + query discipline

Because soft-deleted rows remain in the table, **every read path must exclude
`deletedAt IS NOT NULL` rows** unless it is explicitly an admin/erasure path.
This is enforced at the repository/service layer (a Prisma extension or a shared
base query is introduced when the second soft-deletable model lands — one place,
no duplication).

## Long-term ER design

The full design covers **sixteen entities** (plus the `OutfitItem` join table).
MVP entities land across Sprints 2–8; `Session` and `Consent` were added for the
Auth + Users slice (see
[ADR 0005](./adr/0005-session-and-consent-entities.md)); `ShoppingItem` and
`Connection` are future surfaces documented here so today's keys and
relationships anticipate them.

### Entity relationship diagram

```mermaid
erDiagram
    User ||--|| Profile : has
    User ||--o{ Session : "authenticated by"
    User ||--o{ Consent : grants
    User ||--o| BodyProfile : has
    User ||--o| StyleProfile : has
    User ||--o{ WardrobeItem : owns
    User ||--o{ WardrobeImage : uploads
    WardrobeItem ||--o{ WardrobeImage : "depicted by"
    User ||--o{ Recommendation : receives
    Recommendation ||--|| Outfit : proposes
    Outfit }o--o{ WardrobeItem : "composed of"
    Recommendation ||--o{ Feedback : "rated by"
    User ||--o{ PersonaMemory : remembers
    User ||--o{ Event : "has calendar"
    User ||--o{ Notification : receives
    User ||--o{ ShoppingItem : "wishes (future)"
    User ||--o{ Connection : "relates to (future)"
```

### Entity charters and field sketches

Field sketches are indicative, not final DDL. Each entity lands with its own
migration and its own review. All entities carry the standard `id`, `createdAt`,
`updatedAt`, `deletedAt` (omitted below for brevity).

#### User

The account holder and root of the person graph.

- `email` (unique), `authProviderId` (nullable), `status`.
- Relations: one `Profile`, optional `BodyProfile`/`StyleProfile`, many
  `Session`, `Consent`, `WardrobeItem`, `Recommendation`, `PersonaMemory`,
  `Event`, `Notification`.

#### Profile

Identity and preference facts captured at onboarding and refined over time.

- `userId` (FK, unique — 1:1), `displayName`, `locale`, `timezone`,
  `preferences` (JSON: fabrics avoided, colors never worn, comfort constraints).
- Relation: belongs to one `User`.

#### Session

Server-side session backing short-lived access tokens with refresh and
revocation (see [ADR 0005](./adr/0005-session-and-consent-entities.md)). Owned by
the **Auth** module.

- `userId` (FK), `refreshTokenHash` (a hash — never the raw token),
  `userAgent` (nullable), `ip` (nullable), `expiresAt`, `revokedAt` (nullable),
  `lastUsedAt` (nullable).
- Relation: belongs to one `User`. Indexes: `userId`, `expiresAt`, `deletedAt`.
- Revocation sets `revokedAt`; validation rejects revoked/expired sessions.

#### Consent

Append-mostly ledger of consent grants and revocations, honored across the app
(see [0010](./0010-security.md),
[ADR 0005](./adr/0005-session-and-consent-entities.md)). Owned by the **Users**
module.

- `userId` (FK), `scope` (enum: camera/photos/location/calendar/analytics),
  `granted` (bool), `grantedAt`, `revokedAt` (nullable), `source`
  (onboarding/settings).
- Relation: belongs to one `User`. Indexes: `userId`, `scope`, `deletedAt`.
- The current state of a scope is its latest row; history is preserved for audit.

#### WardrobeItem

A single garment the person owns, as structured data derived from photos.

> **Slice-3 shape finalized in [RFC 0002](./rfc/0002-wardrobe-domain-model.md)
> (Accepted):** `category` (enum) + free `subcategory`, multi-valued
> colors/materials (JSON + indexed `primaryColorFamily`), `pattern`, `brand`,
> `size`, `seasons[]`/`occasions[]`, `formality`, `condition`, `isFavorite`,
> `status` (active/archived, distinct from soft-delete), `provenance`, wear
> aggregates, and an `aiMetadata` column (empty until Slice 4). The sketch below
> is the original M0 outline.

- `userId` (FK), `type` (e.g. shirt, trouser, knit), `color`, `material`,
  `formality` (enum), `season` (enum/array), `condition`, `wearCount`,
  `lastWornAt`.
- Relations: belongs to one `User`; has many `WardrobeImage`; participates in
  many `Outfit`.
- Indexes: `userId`, `type`, `deletedAt`.

#### WardrobeImage

The stored photograph backing (eventually) a wardrobe item. Images live in
Cloudflare R2; the DB holds references, never bytes. **Owned by the Media module**
and created at upload time, before any item exists — the item link is deferred
(see [ADR 0008](./adr/0008-wardrobe-image-media-owned.md)).

- `userId` (FK — ownership, per-user namespacing, erasure), `wardrobeItemId`
  (nullable; linked after detection — no FK until Slice 3), `storageKey` (unique
  R2 key), `contentType`, `sizeBytes`, `width`, `height`, `status`
  (`pending`/`uploaded`/`processed`/`failed`), `processedAt`, `detectionMeta`
  (JSON from vision AI, Slice 4).
- Relations: belongs to one `User`; links to one `WardrobeItem` after detection.
- Indexes: `userId`, `wardrobeItemId`, `deletedAt`.

#### Recommendation

One daily answer to "what should I wear today?" produced by the
`prepare_my_day` orchestration.

- `userId` (FK), `date`, `contextSnapshot` (JSON: weather, calendar, habits used),
  `rationale` (the explanation text), `status` (proposed/accepted/rejected),
  `providerMeta` (which AI provider/model served it — observability).
- Relations: belongs to one `User`; proposes one `Outfit`; has many `Feedback`.
- Indexes: `userId`, `date`.

#### Outfit

A concrete set of wardrobe items forming a recommended look.

- `recommendationId` (FK, unique), plus a join to `WardrobeItem`
  (`OutfitItem` join table: `outfitId`, `wardrobeItemId`, `role`).
- Relations: belongs to one `Recommendation`; composed of many `WardrobeItem`.

#### Feedback

The person's reaction to a recommendation — the input to learning.

- `recommendationId` (FK), `userId` (FK), `signal` (accepted/rejected/rating),
  `rating` (nullable 1–5), `note` (nullable free text).
- Relations: belongs to one `Recommendation` and one `User`.

#### BodyProfile

Physical attributes relevant to fit and comfort.

- `userId` (FK, unique — 1:1), `heightCm`, `sizes` (JSON per garment category),
  `fitPreferences` (JSON). Sensitive; subject to erasure.
- Relation: belongs to one `User`.

#### StyleProfile

The person's derived "Style DNA".

- `userId` (FK, unique — 1:1), `palette` (JSON), `silhouettes` (JSON),
  `formalityRange`, `aesthetics` (JSON), `confidence` (how sure the model is).
- Relation: belongs to one `User`. Recomputed as feedback accrues.

#### PersonaMemory

Durable, personal context that makes advice feel personal — the substrate of
learning.

- `userId` (FK), `kind` (event/preference/observation), `content` (JSON),
  `salience` (weight), `sourceRecommendationId` (nullable FK), `occurredAt`.
- Relation: belongs to one `User`.
- Indexes: `userId`, `kind`, `occurredAt`.

#### Event

The shape of a person's day, from calendar and habit inference.

- `userId` (FK), `title`, `startAt`, `endAt`, `dressCode` (nullable),
  `source` (calendar/inferred), `location` (nullable).
- Relation: belongs to one `User`. Indexes: `userId`, `startAt`.

#### Notification

Outbound messages (the morning nudge, learning updates), delivered via FCM.

- `userId` (FK), `type`, `payload` (JSON), `sentAt`, `readAt`, `status`.
- Relation: belongs to one `User`. Indexes: `userId`, `status`.

#### ShoppingItem (future)

Wishlist / gap-fill suggestions. Documented so future keys are anticipated; not
implemented in the MVP.

- `userId` (FK), `category`, `reason`, `externalRef` (nullable), `status`.

#### Connection (future)

The relationship graph — partner, colleagues, people a person dresses to meet.
Documented for the Circles surface; not implemented in the MVP.

- `userId` (FK), `relatedUserId` (nullable FK), `label`, `context` (JSON).

## GDPR / erasure

Persona is privacy-first (see [0010](./0010-security.md)) and designed for
data-subject erasure from day one.

- **Soft delete is the default.** `deletedAt` marks a row inactive; live reads
  filter it out. This covers "delete my item / my account" from the user's
  perspective immediately.
- **Hard delete is a separate, auditable workflow.** On a verified erasure
  request, a background job (BullMQ — see [0006](./0006-backend.md)) performs a
  cascading physical delete of the user's rows across all tables **and** purges
  their objects from Cloudflare R2 (images) within the policy window.
- **Erasure covers derived data.** `StyleProfile`, `PersonaMemory`, and
  `contextSnapshot`/`providerMeta` blobs are treated as personal data and are
  included in erasure.
- **Referential integrity.** Cascade rules are declared on foreign keys so a
  hard delete cannot orphan rows. The erasure job is idempotent and logs a
  tamper-evident record that erasure occurred (without retaining the erased
  content).

The full erasure runbook and consent model are specified in
[0010](./0010-security.md); the concrete **retention windows** are finalized in
[RFC 0001](./rfc/0001-data-retention-and-erasure.md) (Accepted) — 30-day
grace/erasure, 7-day PITR, GDPR/UK-GDPR baseline.
