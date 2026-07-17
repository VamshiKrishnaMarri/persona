# Product — Wardrobe Experience

Status: **In progress** · Date: 2026-07-17 · Slice: Wardrobe Experience (mobile)
The first vertical feature slice on the live Slice-3 API: a person's digital
collection they can browse, search, filter, favourite, and remove.

---

## User goal

> "Let me see everything I own at a glance, find a specific piece fast, and keep
> my collection tidy — without friction."

Concretely: open Wardrobe → recognise my garments in a grid → filter by category
or search by name → favourite the ones I love → delete what I no longer own. It
must feel instant and trustworthy (nothing disappears or changes unexpectedly).

## Success metrics

Tie into the beta metrics ([validation/0001](../validation/0001-usability-study.md)):

| Metric                         | Definition                                            | Target                      |
| ------------------------------ | ----------------------------------------------------- | --------------------------- |
| Collection load success        | non-error loads ÷ opens                               | **≥ 99%**                   |
| Time to first meaningful paint | open → grid/empty/error visible                       | **< 1 s** on a warm cache   |
| Find success                   | a searched/filtered item is located                   | **≥ 90%** (usability study) |
| Favourite/delete success       | mutations that succeed (post-rollback)                | **≥ 99%**                   |
| Perceived instant actions      | favourite/delete reflected before the network returns | **100%** (optimistic)       |

## Analytics events

Emitted through the typed client sink (`src/lib/analytics.ts`; PII-free, no-op
until PostHog + `analytics` consent are wired). Extends
[validation/0002](../validation/0002-wardrobe-analytics-events.md):

| Event                     | When                                   | Properties   |
| ------------------------- | -------------------------------------- | ------------ |
| `wardrobe_opened`         | collection screen mounts               | —            |
| `wardrobe_search`         | search submitted                       | `hasQuery`   |
| `wardrobe_filter_changed` | a category chip is chosen              | `category`   |
| `wardrobe_item_favorited` | favourite toggled (optimistic)         | `isFavorite` |
| `wardrobe_item_deleted`   | delete confirmed (optimistic)          | —            |
| `wardrobe_item_updated`   | edit saved (edit flow, pending design) | —            |

## Edge cases (handled)

- **Empty wardrobe** → empty state inviting the ＋ add action.
- **No search/filter matches** → distinct "No matches" empty state.
- **Unauthenticated (401)** → "Sign in to see your wardrobe" (no hard failure);
  the auth slice will populate the token (see below).
- **Network/server error** → error state with **Try again** (refetch).
- **Pull-to-refresh** while data is shown → inline refresh, no layout jump.
- **Optimistic rollback** → a failed favourite/delete restores the previous
  cache and the item reappears/reverts.
- **Long labels** → single-line truncation on tiles.
- **Large wardrobe** → first page capped at 100; full pagination is a follow-up.

## Edge cases (open / raised)

- **Offline** (no cached data) → currently the error state; a proper offline
  cache/queue is a later enhancement.
- **Delete undo** → delete is a confirm dialog (no undo toast yet).

## Definition of Done

- [x] Collection grid on the **live Slice-3 API** (TanStack Query).
- [x] Category **filter chips** + client-side **search**.
- [x] **Loading / empty / error / refresh** states.
- [x] **Favourite** + **delete** with **optimistic updates** + rollback.
- [x] **Accessibility**: roles/labels on every control, a11y state on
      favourite/chips, labelled search + progress.
- [x] **Analytics** events wired through the typed sink.
- [x] **Docs**: this spec + design ([0005](../design/0005-wardrobe.md)) + Design
      Review update.
- [x] CI green (typecheck + lint).
- [ ] **Garment details + Edit** screens — **blocked**: no approved design
      (raised in [Design Review 0001](../design/0001-mobile-design-implementation.md)).
      Data hooks (`useWardrobeItem`, `useUpdateItem`) are ready.
- [ ] **Live auth** — the token store is ready; the login slice must populate it
      for real-device data (raised in Design Review 0001).
- [ ] **Server-side search + pagination** — API enhancement (search is
      client-side today); tracked for the wardrobe API.

**Reviewed?** This slice is code-complete for the designed scope; the three
unchecked items are gated on design/auth/API decisions, not on this slice's
implementation. Upload and AI Review do not begin until these are resolved.
