# RFC 0002 — Wardrobe Domain Model (Slice 3 design review)

Status: **Accepted** — 2026-07-15 (design finalized; implemented in Slice 3)
Date: 2026-07-15
Author: Founding engineering team
Informs: Slice 3 (Wardrobe) · would refine [0004-database](../0004-database.md)
(`WardrobeItem`, `WardrobeImage`) and [0021-domain-model](../0021-persona-domain-model.md)

> **Design only.** No code, schema, or migration is written; the roadmap is
> unchanged. This RFC gets the Wardrobe domain **shape** right before Slice 3
> implements it — because a wrong _shape_ is expensive to change after users have
> thousands of items, while adding cheap columns later is easy. Gender-inclusive
> throughout ([0002](../0002-product.md)): garments are modeled by **attributes**,
> never gender.

## Summary

Reviews the current Wardrobe domain, proposes a future-proof `WardrobeItem` (+
`WardrobeImage`, and a designed-but-deferred `WearEvent`/`Outfit`), separates the
**minimum viable** shape from **later** enrichment, and calls out the handful of
**hard-to-reverse** schema decisions to get right now.

## 1. Current domain & missing concepts

Today ([0004](../0004-database.md)/[0021](../0021-persona-domain-model.md), ADR 0008):

- **`WardrobeItem`**: `type`, `color`, `material`, `formality`, `season`,
  `condition`, `wearCount`, `lastWornAt`.
- **`WardrobeImage`** (Media-owned): R2 reference + `detectionMeta` (JSON);
  `wardrobeItemId` is a nullable column, FK **promoted in Slice 3**.
- **`Outfit`/`OutfitItem`**: `Outfit` is **1:1 with `Recommendation`**.

**Missing or under-modeled (vs. the requested capabilities):**

| Capability        | Gap today                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| Multiple images   | 1:N exists, but **no primary/cover image** and no ordering                                                         |
| Categories        | `type` is a **free string** — no normalized category/subcategory                                                   |
| Colors            | **single `color` string** — garments have several colors                                                           |
| Materials         | **single `material` string** — often multi-material (e.g. 60/40)                                                   |
| Patterns          | **absent**                                                                                                         |
| Brand             | **absent**                                                                                                         |
| Size              | **absent**                                                                                                         |
| Seasons           | present, but must be a **set** (an item spans seasons)                                                             |
| Occasions         | **absent** as a first-class tag (distinct from formality)                                                          |
| Wear history      | only aggregates (`wearCount`/`lastWornAt`) — **no per-wear events**                                                |
| Favorite          | **absent**                                                                                                         |
| Archive state     | **absent** — and must not be conflated with soft-delete                                                            |
| AI metadata       | `detectionMeta` exists on the image, but **no attribute provenance** (user vs AI) or confidence, no embedding home |
| Shopping          | `ShoppingItem` is a future surface — **no item→product link**                                                      |
| Outfit generation | `Outfit` is **coupled 1:1 to `Recommendation`** — blocks saved/standalone/multiple outfits                         |

## 2. Proposed future-proof model

Design decisions (the "how", not final DDL):

- **Category = normalized enum + free subcategory.** `category` (stable enum:
  `TOP`, `BOTTOM`, `ONE_PIECE`, `OUTERWEAR`, `FOOTWEAR`, `ACCESSORY`,
  `UNDERGARMENT`, `OTHER` — shape-based, **gender-neutral**) + `subcategory`
  (string, evolving vocabulary — not an enum). Never a free-text `type`.
- **Colors = multi-valued with a normalized family.** A `colors` list of
  `{ family, name?, hex?, isPrimary }` where `family` is a `ColorFamily` enum
  (for matching). Keep a denormalized `primaryColorFamily` column for cheap
  filtering. (JSON list for MVP; promote to a `WardrobeItemColor` table if/when
  recommendation needs indexed color queries — Sprint 5+.)
- **Materials = multi-valued** `{ name, percentage? }` list (JSON for MVP).
- **Pattern** = single `Pattern` enum (`SOLID`, `STRIPED`, `CHECKED`, `FLORAL`,
  `GRAPHIC`, `DOTTED`, `TEXTURED`, `OTHER`).
- **Brand / size** = nullable strings (brand normalization and a structured size
  system — which depends on `BodyProfile` — are later; sizes are brand/region
  specific, so **do not over-normalize**).
- **Seasons / occasions = enum arrays** (`Season[]`, `Occasion[]`) — an item
  belongs to several. `Occasion` (`CASUAL`, `WORK`, `FORMAL`, `ACTIVE`, `LOUNGE`,
  `EVENING`, `SPECIAL`) is distinct from `formality` (a scale).
- **Favorite / archive** = `isFavorite: boolean` and a lifecycle
  `status: ACTIVE | ARCHIVED` — **separate from `deletedAt`** (archive = still
  owned, hidden from rotation; delete = removal).
- **Wear history** = aggregates now (`wearCount`, `lastWornAt`) + a **designed**
  `WearEvent` entity (`{ userId, wardrobeItemId, wornAt, occasion?, outfitId?,
note? }`) implemented later; aggregates are derivable from events, and events
  are additive, so aggregate-first is safe.
- **AI metadata + provenance.** Raw detection stays in
  `WardrobeImage.detectionMeta`. The item carries **effective, user-editable
  attributes** plus a small provenance marker per AI-settable field
  (`source: USER | AI`, `confidence?`) so **AI never silently overwrites a
  user-confirmed value**. An `aiMetadata` JSON (labels, confidence, and a
  **versioned** embedding reference — `{ vector, modelVersion }`) is the future
  home for semantic search. Null until Slice 4 (Vision).
- **Shopping** stays out of Wardrobe: an optional `provenance: OWNED | WISHLIST |
GIFTED` covers intent; a real item↔product link lives in the future `Shopping`
  surface, not on `WardrobeItem` (module boundary).
- **Outfits** should be **decoupled from `Recommendation`** (an `Outfit` can be
  user-saved or generated independently; a `Recommendation` _references_ one).
  This is a Recommendations-module change (Sprint 7+), **out of Slice 3 scope**,
  flagged here so we don't cement the 1:1 coupling.

### Illustrative sketch (NOT to be implemented until approved)

```
model WardrobeItem {
  id            String   @id @db.Uuid
  userId        String                       // FK → User, cascade
  name          String?                      // user label
  category      WardrobeCategory
  subcategory   String?
  brand         String?
  size          String?
  pattern       Pattern?
  formality     Formality?
  condition     Condition?
  primaryColorFamily ColorFamily?            // denormalized for filtering
  colors        Json      @default("[]")     // [{family,name,hex,isPrimary}]
  materials     Json      @default("[]")     // [{name,percentage}]
  seasons       Season[]
  occasions     Occasion[]
  isFavorite    Boolean   @default(false)
  status        ItemStatus @default(ACTIVE)  // ACTIVE | ARCHIVED
  provenance    Provenance @default(OWNED)   // OWNED | WISHLIST | GIFTED
  wearCount     Int        @default(0)
  lastWornAt    DateTime?
  aiMetadata    Json?                         // detected labels/confidence/embedding ref — Slice 4+
  // audit + soft delete (conventions, 0004); images WardrobeImage[]; wearEvents (later)
}
```

`WardrobeImage` additions: `isPrimary Boolean`, `position Int?`, and the promoted
`wardrobeItemId` FK (nullable during upload, set on link — ADR 0008).

## 3. MVP vs. later

Guiding rule: include what is **cheap and hard to retrofit** (multi-valued
shapes, category, provenance, status); defer what is **expensive or uncertain**.
Balanced against "no speculative infrastructure" — so scalar _tags_ that are
trivial to add later are optional for the first cut.

| Bucket                                       | Fields / entities                                                                                                                                                                                                                                                                                                                                |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Minimum viable (Slice 3)**                 | `category`+`subcategory`, `name`, **multi-valued `colors`** (+`primaryColorFamily`), **multi-valued `materials`**, `seasons[]`, `isFavorite`, `status` (active/archived), `wearCount`/`lastWornAt`; `WardrobeImage` primary-flag + FK promotion; CRUD + repository ports/adapters + OpenAPI + tests.                                             |
| **Recommended for MVP (cheap, high value)**  | `pattern`, `occasions[]`, `brand`, `size`, `formality`, `condition`, `provenance`, `aiMetadata` **column present but null**, per-field AI provenance markers.                                                                                                                                                                                    |
| **Later (expensive / uncertain — additive)** | `WearEvent` (Sprint 8 learning), `aiMetadata` **population** + embeddings + provenance enforcement (Slice 4 Vision), color/material **normalized tables** (Sprint 5+ if reco needs indexed queries), item↔product **shopping link** (Shopping backlog), **Outfit decoupling** + generation (Sprint 7+), brand normalization / structured sizing. |

Manual attribute entry is the MVP; **no Vision AI** (per roadmap) — the AI fields
exist as a home, unpopulated.

## 4. Hard-to-reverse schema mistakes to avoid now

1. **Single-valued color/material.** Retrofitting multi-color onto thousands of
   items is a painful backfill + UI change. **Model as lists from day one.**
2. **Free-text `type` instead of a normalized `category`.** Inconsistent values
   wreck filtering and recommendation; normalizing later needs data cleanup.
3. **No attribute provenance.** Without `source: USER|AI`, Slice 4 Vision will
   overwrite user edits (or you can't tell confidence); backfilling provenance is
   guesswork. **Design it now, even though MVP is all-user.**
4. **Archive == soft-delete.** Implementing "archive" via `deletedAt` loses the
   distinction. **Separate `status` from `deletedAt`.**
5. **`Outfit` locked 1:1 to `Recommendation`.** Blocks saved/standalone/multiple
   outfits; expensive to decouple once outfits exist. **Design Outfit to stand
   alone** (fix lands with Sprint 7, not Slice 3).
6. **Over-using DB enums for volatile vocabularies** (subcategory, brand).
   Postgres enum add is easy; rename/remove is a migration. **Enums only for
   stable small sets** (category, season, occasion, pattern, status, colorFamily);
   strings/reference tables for evolving ones.
7. **Single-valued season/occasion.** Items span several — **use sets/arrays.**
8. **Unversioned embeddings.** If/when embeddings land, store `{vector,
modelVersion}` so model upgrades stay comparable.

## 5. Trade-offs & recommendations

- **JSON vs. enum-array vs. related table** for multi-valued attributes: JSON is
  fastest to ship but not indexable; enum arrays are type-safe and queryable with
  enum-evolution friction; related tables are fully queryable but heavier.
  **Recommendation:** enum arrays for stable sets (`seasons`, `occasions`); JSON
  for `colors`/`materials` in MVP **plus** a denormalized `primaryColorFamily`
  column for the one query reco needs early; promote colors/materials to tables
  only when indexed matching is required.
- **Richness now vs. speculation:** get the **shapes** right now (they're the
  costly-to-change part); treat scalar tags as optional MVP polish. This honors
  "no speculative infrastructure" while avoiding the expensive migrations.
- **Ownership/boundaries:** `WardrobeItem`/`WearEvent` are **Wardrobe**-owned;
  `WardrobeImage` stays **Media**-owned (ADR 0008); `Outfit` stays
  **Recommendations**-owned. Slice 3 must not pull Shopping or Outfit concerns
  into Wardrobe.

**Final recommendation:** implement the **Minimum-viable + Recommended-for-MVP**
buckets in Slice 3 (they include every hard-to-reverse shape), leave the AI and
shopping/outfit concerns as designed-but-empty seams, and defer `WearEvent`,
embeddings, normalized attribute tables, and Outfit decoupling to their sprints.
This makes the Wardrobe domain correct and future-proof without over-building.

## Alternatives considered

- **Ship the current thin `WardrobeItem` as-is** (type/color/material strings) —
  fastest, but bakes in mistakes #1–#2, the costliest to undo. Rejected.
- **Fully normalized taxonomy now** (category/color/material/brand all reference
  tables) — maximally flexible but heavy and speculative for MVP. Deferred.

## Risks

- Getting the enum sets wrong (missing a category/occasion) — mitigated by an
  `OTHER` member and enum-add being a cheap migration.
- Attribute richness could slow the CRUD UI — mitigated by MVP capturing few
  fields while the schema holds the right shape.

## Rollout (when Accepted — not now)

Feeds Slice 3: on approval, this refines [0004](../0004-database.md)'s
`WardrobeItem`/`WardrobeImage` charters and [0021](../0021-persona-domain-model.md),
and Slice 3 implements the MVP buckets. No implementation until Slice 3 begins
(after the Infrastructure Milestone closes).

## Resolved decisions (2026-07-15)

1. **MVP field cut — include the recommended tags** (all optional/nullable):
   `pattern`, `occasions[]`, `brand`, `size`, `formality`, `condition`,
   `provenance`, and an empty `aiMetadata` column, on top of the mandatory shapes.
2. **Colors & materials — JSON now** plus a denormalized, indexed
   `primaryColorFamily` column; promote to normalized tables in Sprint 5+ only if
   recommendation needs indexed matching.
3. **Category enum — accepted** as the 8-member shape-based set (`TOP`, `BOTTOM`,
   `ONE_PIECE`, `OUTERWEAR`, `FOOTWEAR`, `ACCESSORY`, `UNDERGARMENT`, `OTHER`);
   specifics live in the free `subcategory`.
4. **Outfit decoupling — deferred to Sprint 7.** `Outfit` does not exist yet; it
   will be modeled decoupled from `Recommendation` when first built
   (Recommendations module). Nothing in Slice 3.

This shape is implemented in **Slice 3** (which is gated on the Infrastructure
Milestone closing); it is not built by accepting this RFC.
