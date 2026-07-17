# Product — Garment Capture Experience

Status: **In progress** · Date: 2026-07-17 · Slice: Garment Capture (mobile)
The journey from choosing a garment photo to a successful AI analysis — the
entry point to a person's wardrobe.

---

## User goal

> "Let me photograph a garment (or pick one from my gallery) and have Persona do
> the boring part — figure out what it is — so I just confirm."

Concretely: tap ＋ → take/choose photos → watch it analyze → get a drafted
garment ready to review. It must feel effortless and never lose my photos.

## Success metrics

Feed the beta metrics ([validation/0001](../validation/0001-usability-study.md)):

| Metric                 | Definition                                      | Target     |
| ---------------------- | ----------------------------------------------- | ---------- |
| Capture completion     | reach "Suggestions ready" ÷ capture starts      | **≥ 75%**  |
| Upload success         | photos uploaded ÷ photos picked (after retries) | **≥ 98%**  |
| Time to analysis       | first photo picked → analysis started           | **< 20 s** |
| Analysis success       | `suggested` ÷ analyses requested                | **≥ 90%**  |
| Quality-gate rejection | `rejected_quality` ÷ analyses                   | **< 15%**  |
| Abandonment            | capture starts with no uploaded photo           | **< 20%**  |

## Analytics events

Through the typed client sink (`src/lib/analytics.ts`; PII-free). Extends
[validation/0002](../validation/0002-wardrobe-analytics-events.md):

| Event                        | When                       |
| ---------------------------- | -------------------------- |
| `item_create_started`        | capture opened (`source`)  |
| `photo_uploaded`             | a photo finishes uploading |
| `garment_analysis_requested` | analysis queued            |

(`garment_analysis_suggested` / `_rejected_quality` are emitted server-side.)

## Edge cases (handled)

- **Permission denied** (camera/photos) → inline message, no crash.
- **Upload failure** → per-photo retry; local photo preserved.
- **Analysis failure / quality reject / timeout** → error state that **keeps
  uploads**; Try again re-analyzes without re-uploading.
- **Multiple photos** → front/back/detail; the first is analyzed initially.
- **Unauthenticated** → API calls fail into the error branch (auth pending).

## Edge cases (open / raised)

- **Resume after app kill** → the draft item + images persist server-side, but
  the in-progress UI is session-scoped; full resume is a follow-up.
- **Background upload continuation** → uploads run while the screen is mounted.

## Definition of Done

- [x] Camera + gallery via `expo-image-picker` (+ permission strings).
- [x] Multiple photo slots (front/back/detail); first image analyzed.
- [x] Resilient uploads (per-photo retry; uploads survive analysis failure).
- [x] Draft item + image linking on the live API.
- [x] Staged-progress analysis animation (ADR 0011) via the shared pattern.
- [x] Composed exclusively from `@persona/ui`; reusable UX (`StagedProgress`)
      extracted to `packages/ui/patterns`.
- [x] Accessibility on all controls; analytics events wired.
- [x] Docs: this spec + [design 0007](../design/0007-garment-capture.md) +
      inventory update. CI green (typecheck + lint).
- [ ] **Review & Verify** screen — the **next slice** (no approved design;
      Design Review 0001). Capture routes to the wardrobe on success.
- [ ] **Live auth** — token required; login slice pending.
- [ ] **On-device verification** — camera/gallery/upload need a real device (can't
      be exercised in CI); the code is typed + linted green.
