# Logo usage

Rules for applying the Persona mark and lockups. Files live in [`logo/`](./logo).

## Clear space

Keep a clear margin around the logo equal to the **height of the hanger hook**
(≈ the mark's cap unit) on all sides. Nothing — type, edges, other marks —
intrudes into this space.

## Minimum size

| Asset             | Minimum      |
| ----------------- | ------------ |
| Mark (app/UI)     | 24 px height |
| Mark (print)      | 8 mm height  |
| Horizontal lockup | 120 px width |
| Vertical lockup   | 96 px width  |

Below these, legibility of the profile + hook degrades — use the mark alone.

## Safe area (app icon)

The store icon is full-bleed on `#0B0B0D`; the mark occupies the centered ~60%.
For the Android adaptive icon, keep the mark inside the centered **66% safe
zone** — the outer ring is clipped by the launcher mask.

## Scaling rules

- Scale the mark **proportionally** only; never stretch or skew.
- The gradient runs top-left → bottom-right; keep its direction when scaling.
- Prefer the **SVG** for any size; the PNGs are fixed-resolution exports.

## Background rules

| Background         | Use variant                           |
| ------------------ | ------------------------------------- |
| Dark / black       | `persona-mark.svg` (gold) or `-white` |
| Light / ivory      | `persona-mark-black.svg` or `-gold`   |
| Photography        | `-white` on a scrim, or `-mono`       |
| Single-color print | `persona-mark-mono.svg`               |

Maintain contrast; the gold gradient needs a dark or muted ground to read as
premium (it is the primary, on-brand treatment).

## Incorrect usage

Do **not**:

- recolor the mark outside the approved palette,
- add effects (drop shadows, bevels, outlines, glows),
- rotate, stretch, skew, or condense it,
- place the gold mark on a busy or low-contrast background,
- re-typeset the wordmark in a different face (use the delivered vector),
- reconstruct the mark from a raster — always use the vector source.
