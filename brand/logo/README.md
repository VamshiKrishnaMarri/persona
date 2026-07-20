# Logo — required production files

Vector source for the Persona logo: the gold **face/profile "P" mark** (a woman's
profile forming the bowl of a P, with a hanger hook). These are **brand-surface**
assets (marketing + the master the app-icon/splash PNGs are exported from).

**Delivered (v1, 2026-07-20):** `persona-mark.svg` (gold) + `-gold` / `-white` /
`-black` / `-mono` variants, `persona-wordmark.svg`, `logo-horizontal.svg`,
`logo-stacked.svg`. Original vector build of the approved concept — editable SVG.

> **Not bundled into app screens.** Per the canonical decision (see
> [`../usage.md`](../usage.md)), product surfaces (Welcome + in-app) keep the ✦
> sparkle + PERSONA wordmark from the approved mockups. These SVGs live here as
> the brand source of truth; they are wired into a screen only if a future design
> revision calls for it.

## Required files

| File                   | Format | Spec                                                          | Intended usage                                |
| ---------------------- | ------ | ------------------------------------------------------------- | --------------------------------------------- |
| `persona-mark.svg`     | SVG    | Square-ish `viewBox`, no raster embeds, gold + a mono variant | The mark alone; master for icon/splash export |
| `persona-wordmark.svg` | SVG    | Baseline-aligned `viewBox`; "persona" logotype                | Wordmark alone                                |
| `logo-horizontal.svg`  | SVG    | Mark + wordmark side-by-side, cleared spacing baked in        | Headers, marketing, email                     |
| `logo-stacked.svg`     | SVG    | Mark above wordmark                                           | Splash master, marketing, print               |

**Requirements:** optimized SVG (e.g. SVGO), explicit `viewBox`, strokes/paths
outlined where color must be exact, transparent background. Provide a mono
(single-color) variant of the mark for small/monochrome contexts.
