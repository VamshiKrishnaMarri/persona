# Design 0005 — Wardrobe Collection

Status: **Implemented (collection)** · Date: 2026-07-17
The "My Collection" screen (mockup) as a production vertical slice on the live
Slice-3 API. Detail + edit screens have no approved design and are **not**
invented (raised in [0001 §8](./0001-mobile-design-implementation.md)).

---

## Layout & spacing

- **Header:** "My Collection" (title 24) + a search toggle (Lucide `Search`/`X`).
  24px page padding; 16px below the header.
- **Search (toggled):** a dark rounded field (44px) with a leading icon; clears
  on close.
- **Filter chips:** horizontal `Chip` row — All · Tops · Bottoms · Shoes · Outers
  (→ `top`/`bottom`/`footwear`/`outerwear`). Selected = ivory pill.
- **Grid:** 2-column `FlatList`, 16px gaps. Tile = square `ImagePlaceholder`
  (curated stand-in), favourite heart overlay (top-right), name + "…" row below.

## States

| State            | Treatment                                                       |
| ---------------- | --------------------------------------------------------------- |
| Loading          | skeleton grid (no spinner, per [0004 motion](./0004-motion.md)) |
| Empty (no items) | sparkle + "Your wardrobe is empty" + ＋ hint                    |
| Empty (filtered) | "No matches" + adjust hint                                      |
| Error            | "Couldn't load…" + **Try again**                                |
| Error (401)      | "Sign in to see your wardrobe" (no retry; auth prompt)          |
| Refresh          | native pull-to-refresh, inline                                  |

## Interactions

- **Favourite:** heart on the tile (and in the "…" sheet) → **optimistic** toggle
  (cache updates instantly; rolls back on failure).
- **Delete:** "…" → platform action sheet → destructive confirm → **optimistic**
  removal (rolls back on failure). A native sheet, not invented UI.
- **Search:** client-side over the loaded page (name/subcategory/brand/category);
  server-side search is a tracked API follow-up.
- **Filter:** re-queries the API by category.

## Accessibility

- Every control has an `accessibilityRole` and a specific `accessibilityLabel`
  (e.g. "Favourite Blue Oxford", "Actions for Beige Chinos").
- Favourite/chips expose `accessibilityState` (`selected`); the loading grid is a
  `progressbar`; the search field is labelled.
- Touch targets ≥ 30px with `hitSlop`; single-line truncation avoids overflow.

## Components used

`AppText`, `Chip`, `Button` (ghost, retry), `ImagePlaceholder` + the feature
components `FilterChips`, `GarmentTile`, `LoadingGrid`/`EmptyState`/`ErrorState`.
Data via `useWardrobeItems` / `useToggleFavorite` / `useDeleteItem`
(`src/features/wardrobe/api`).

## Deferred (raised, not invented)

- **Garment detail + Edit screens** — no approved mockup. `useWardrobeItem` +
  `useUpdateItem` hooks exist and are ready to back them once designed.
- **View toggle** (grid/list) seen in the mockup — omitted until confirmed; grid
  only for now.
- **Live auth** — token store ready; login slice pending.
