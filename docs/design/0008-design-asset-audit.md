# Design 0008 — Design Asset Audit

Status: **Master vector kit v1 delivered — wired & verified** · Date: 2026-07-20

Records, per asset, the expected asset, current implementation, and compliance
status. Updated 2026-07-20: the first master vector brand kit was built from the
approved concept and wired into the app.

## Master vector build (v1)

The approved brand **concept** (raster board) was used as the visual source of
truth to author an **original, editable master vector kit** — not a trace of an
existing vector file and not a crop/upscale of the board. Built from one shared
geometry (hanger hook + P-bowl + feminine profile), rendered and iterated
visually, delivered as SVG + PNG exports under [`/brand`](../../brand).

- **Logo:** `persona-mark.svg` (gold gradient) + `-gold` / `-white` / `-black` /
  `-mono` variants; `persona-wordmark.svg`; `logo-horizontal.svg`;
  `logo-stacked.svg`.
- **App assets:** `app-icon-1024.png` (1024², opaque), `adaptive-icon.png`
  (1024², transparent), `favicon.png` (48²) + editable masters.
- **Splash:** `splash-logo.png` (transparent) + master.
- **Wired:** `apps/mobile/app.config.js` consumes icon/splash/adaptive/favicon.
  **Verified with `expo prebuild`** — the native iOS `AppIcon` + splash assets
  generated from `/brand` with no errors (out-of-root path resolves).

This is a v1 master for review. It is an original interpretation faithful to the
concept's identity (profile + hanger + P, black & gold, minimal geometry), not a
pixel-clone of the rendered board.

## Compliance report

Legend: **Correct** (approved asset/treatment in use) · **Placeholder** (approved
interim, awaiting source) · **Missing** · **Incorrect**.

| Asset                         | Expected (source of truth)                  | Current                                                                     | Status                     |
| ----------------------------- | ------------------------------------------- | --------------------------------------------------------------------------- | -------------------------- |
| **Brand mark (face/profile)** | Gold mark, vector                           | `brand/logo/persona-mark.svg` (+ 4 variants) — v1 master                    | **Correct**                |
| **Brand wordmark**            | "persona" logotype, vector                  | `brand/logo/persona-wordmark.svg` — editable text (Satoshi + outline final) | **Correct** (font interim) |
| **App icon**                  | Mark on ground, 1024² opaque                | `brand/icons/app-icon-1024.png`; wired; prebuild-verified                   | **Correct**                |
| **Adaptive icon**             | Transparent foreground, safe zone           | `brand/icons/adaptive-icon.png`; wired                                      | **Correct**                |
| **Splash**                    | Mark on `#0B0B0D`                           | `brand/splash/splash-logo.png`; wired; prebuild-verified                    | **Correct**                |
| **Favicon (web)**             | Simplified mark                             | `brand/icons/favicon.png`; wired                                            | **Correct**                |
| **Product wordmark**          | Letter-spaced **PERSONA** (approved mockup) | Implemented (Inter interim); verified on device                             | **Correct** (font interim) |
| **Sparkle (product mark)**    | ✦ on Welcome/in-app (approved mockup)       | Implemented                                                                 | **Correct**                |
| **Brand colors**              | Approved palette                            | Tokens; mirrored in `brand/colors.md`                                       | **Correct**\*              |
| **Status colors**             | success / warning / error                   | Added to tokens (`colors.status`, muted); `brand/colors.md`                 | **Correct** (proposed)     |
| **Gradients**                 | Gold + iridescent CTA                       | Tokens; verified on device                                                  | **Correct**\*              |
| **Typography**                | **Satoshi**                                 | **Inter** interim (approved); text styles in `brand/typography.md`          | **Placeholder**            |
| **Icons (UI)**                | Thin-line set                               | **Lucide** interim (approved); verified                                     | **Correct**\*              |
| **Welcome**                   | Approved mockup 1                           | Sparkle + PERSONA + ivory pill; verified on device                          | **Correct**                |
| **Navigation**                | Bottom shell                                | Built; Lucide; verified on device                                           | **Correct**\*              |
| **Home hero / Collection**    | With outfit/garment photography             | Layout built; `ImagePlaceholder` (no photography)                           | **Placeholder**            |
| **Buttons**                   | Ivory pill · iridescent CTA · ghost         | Fixed 2026-07-19; verified on device                                        | **Correct**                |
| **Motion**                    | [Motion 0004](./0004-motion.md)             | Implemented                                                                 | **Correct**                |

\* Matches an approved decision (tokens locked; Lucide/Inter interim).

## Remaining work

1. **Review the v1 mark** and request refinements (the profile/hook geometry is
   editable SVG).
2. **Satoshi** — license + bundle the font, set the wordmark in it and outline to
   paths; swap the token `family` map (Typography → Correct).
3. **PDF exports** — produce from a vector app (SVG is the portable master).
4. **Photography** — outfit/garment image set for Home hero + Collection.
5. **Final on-springboard check** — the app icon is verified via prebuild's
   native asset generation; the home-screen check happens on the next dev build
   (`expo run:ios`), since Expo Go shows its own icon/splash.
6. Confirm sampled hex vs. brand source (0001 §4).

## Outcome

- **Delivered:** original master vector brand kit (logo system, app icons,
  splash) + status colors + type styles + logo-usage + export docs, wired and
  prebuild-verified.
- **Screens changed:** none — branding is delivered via config/assets; no
  UI/navigation code changed. Product surfaces keep the approved sparkle +
  PERSONA wordmark.
- **Still open:** Satoshi, PDF, photography, v1 design review.
