# Design 0007 — Garment Capture

Status: **Implemented (journey)** · Date: 2026-07-17
The complete journey from choosing a garment photo to a successful AI analysis —
not just an upload screen. Composed exclusively from `@persona/ui` (+ the
feature's `PhotoSlot`). Feature logic lives in `useGarmentCapture`.

Entry: the ＋ tab. Flow phases: **capturing → analyzing → done** (with an
**error** branch that preserves uploads).

---

## Phases

**Capturing.** Title, prompt, and three photo slots (**Front · Back · Detail**)
laid out with the `Row` layout primitive. Tapping a slot opens a shared
`BottomSheet` offering **Take a photo** (camera) or **Choose from gallery** —
both real, via `expo-image-picker` with runtime permission prompts. Each picked
photo uploads immediately in the background; the slot shows an "Uploading…" then
the photo, or a tap-to-**Retry** on failure. Footer CTA: **Analyze garment**
(a `GradientButton` once ≥1 photo is uploaded; a disabled ghost `Button` before).

**Analyzing.** The `StagedProgress` pattern (ADR 0011, deviation #3) walks the
stages — Checking photo → Detecting garment → Extracting details → Organising →
Ready — as the client polls the item, snapping to Ready on success. No spinner.

**Done.** An `EmptyState` "Suggestions ready" with **Review** (→ the wardrobe;
the Review & Verify screen is the next slice) and **Add another** (reset).

**Error.** An `ErrorState` with **Try again** (re-analyze — uploads are kept) and
**Back to photos**. Nothing is lost.

## Multiple photos

Front / back / detail slots are supported; **only the first uploaded image is
analyzed initially** (per the brief). All photos are linked to the draft item,
so later analysis can use them.

## Resilience (preserve uploads across failures)

- Each photo uploads independently; a failed upload keeps its local URI for a
  one-tap **retry** (no re-pick).
- Uploaded images + the draft item persist **server-side**; an analysis failure
  returns to a state where **Try again** re-runs analysis without re-uploading.
- The draft item is created once (`category: other`) and reused for the session.

## Components used

`Screen`, `Row`, `AppText`, `BottomSheet`, `Button`, `GradientButton`,
`EmptyState`, `ErrorState`, `ImagePlaceholder` (now supports a real `uri`), and
the `StagedProgress` pattern — all from `@persona/ui`. `PhotoSlot` is the only
feature-specific component and composes shared primitives.

## Accessibility

Slots, source options, and actions carry roles + specific labels; the staged
progress is a `progressbar`; the retry affordance is labelled.

## Deferred / raised

- **Review & Verify** screen (suggested-vs-verified, deviation #4) is the **next
  slice** — no approved design yet (Design Review 0001). Capture ends by routing
  to the wardrobe.
- **Per-stage backend streaming** — the pipeline runs as one async job; the
  stepper advances client-side while polling. Real per-stage progress is a future
  server enhancement.
- **Live auth** — the flow calls the guarded Media/Wardrobe/Analysis APIs; needs
  a token (auth-store; dev token for now). Login slice pending.
- **Vision provider** — analysis uses the `stub` provider until the benchmark
  selects one; `VISION_ENABLED` gates the analysis endpoint.
