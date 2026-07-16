# ADR 0008 — WardrobeImage is Media-owned, user-scoped, and linked to a wardrobe item after detection

Status: Accepted
Date: 2026-07-14
Deciders: Founding engineering team

## Context

Slice 2 (Media) introduces the `WardrobeImage` entity and must satisfy a hard
constraint from the Day-2 directive: **Media stays independent of Wardrobe** — no
AI detection or wardrobe business logic yet.

The original charter in [0004](../0004-database.md) sketched `WardrobeImage` with
a `wardrobeItemId` foreign key and no `userId`, implying an image always belongs
to an existing `WardrobeItem`. But the real flow — and the event ordering in
[0014](../0014-event-architecture.md) — is **upload-first**: a client uploads a
photo (`PhotoUploaded`) _before_ any `WardrobeItem` exists; vision detection later
(`WardrobeAnalyzed`, Slice 4) creates the item and links it. Also, the `Wardrobe`
table does not exist until Slice 3, so a non-null FK to it now is impossible and
would couple Media to Wardrobe.

## Decision

**We will model `WardrobeImage` as a Media-owned, user-scoped reference created at
upload time, with the wardrobe-item link deferred.**

- **Owner:** the **Media** module (docs/0006-backend.md). Media owns the R2 object
  lifecycle and the reference row; it does not interpret content.
- **User-scoped:** `userId` FK → `User` (which exists). This backs per-user object
  namespacing (`wardrobe/<userId>/…`, docs/0010-security.md), ownership checks,
  and the erasure cascade (`onDelete: Cascade`).
- **Deferred item link:** `wardrobeItemId` is a **nullable plain column** (`@db.Uuid`)
  with **no `@relation`** — no FK to a Wardrobe table. Slice 3/4 adds the relation
  (and its FK) in a later migration once `WardrobeItem` exists. This is what keeps
  Media independent of Wardrobe.
- **Lifecycle:** a `WardrobeImageStatus` enum (`pending` → `uploaded` → `processed`
  / `failed`) tracks the reference from "signed URL issued" to "bytes confirmed" to
  "detection done". Adds `sizeBytes`, `width`, `height`, `detectionMeta` (JSON,
  filled in Slice 4). Follows all [0004](../0004-database.md) conventions.

## Consequences

**Easier**

- Media ships end-to-end (signed upload → reference → download) with **zero
  dependency on Wardrobe** — exactly the Day-2 constraint.
- Matches the documented event flow: image exists before item; detection links
  them later without a data migration on live rows.
- Erasure and per-user isolation work from day one via `userId`.

**Harder / obligations**

- **Done (Slice 3):** the `WardrobeItem` relation + FK on `wardrobeItemId` were
  added (`onDelete: SetNull`) in an additive migration. Linking is driven by the
  Wardrobe service (which validates the item is owned and the image uploaded);
  the dependency is one-directional (Media still never imports Wardrobe).
- `wardrobeItemId` had no referential integrity before Slice 3 (accepted: it was
  null until linked, and linking is server-controlled).
- Updates the [0004](../0004-database.md) `WardrobeImage` charter (adds `userId`,
  `status`, `sizeBytes`; makes `wardrobeItemId` nullable). Recorded here rather
  than changed silently (docs/0013-rfcs.md).

**Rejected: require a `wardrobeItemId` FK now.** It would force building Wardrobe
before Media, couple the two modules, and contradict the upload-first flow. The
nullable, relation-less column is the minimal shape that keeps the boundary clean.
