# Design 0008 — Design Asset Audit

Status: **Awaiting production assets** · Date: 2026-07-20

Records, per asset, the expected asset, current implementation, and a compliance
status. Updated 2026-07-20 with canonical brand decisions and the `brand/`
scaffolding; a full rerun follows once production assets are delivered.

## Headline finding

**No production brand-asset source file exists in this repository yet** — not the
logo, wordmark, app icon, or splash. The Persona branding was shown as **raster
mockup boards** (`persona1–3.jpeg`, design references only). Re-verified
2026-07-20: no `brand/` binaries on disk, in history, or in Downloads.

Per policy the raster boards are **not traced, cropped, upscaled, or recreated**.
The infrastructure to consume real exports is now in place (below); the assets
themselves are pending delivery from design.

## Canonical decisions (2026-07-20)

1. **Tagline:** **WEAR YOUR CONFIDENCE** (the board's "Become your best self"
   variant is superseded).
2. **Brand surfaces** (app icon, splash, marketing) → the **gold face/profile
   mark + wordmark**.
3. **Product surfaces** (Welcome + in-app) → the approved mockups: **keep the ✦
   sparkle + PERSONA wordmark**. This is the approved treatment, **not a
   placeholder** — corrects the earlier classification of these items.
4. **Production assets only** — no tracing/cropping/upscaling from the boards.

## Scaffolding in place (2026-07-20)

- **`brand/`** kit created — `logo/`, `icons/`, `splash/` (each with a README
  specifying required files: name, format, dimensions, usage), plus `colors.md`,
  `typography.md`, `usage.md` populated from the locked tokens + decisions above.
- **`apps/mobile/app.config.js`** — dynamic Expo config that wires the icon /
  splash / adaptive-icon / favicon **only when the files exist** under `brand/`.
  Verified: with assets absent it resolves to app.json unchanged (no `icon`, no
  `splash`, package + plugins intact) — **no behavior change, no build break**.

## Compliance report

Legend: **Correct** (approved asset/treatment in use) · **Placeholder** (approved
interim, awaiting source) · **Missing** (production asset pending) · **Incorrect**.

| Asset                         | Expected (source of truth)                       | Current                                                                | Status                     |
| ----------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------- | -------------------------- |
| **Brand mark (face/profile)** | Gold mark, vector — brand surfaces               | `brand/logo/persona-mark.svg` **pending delivery**                     | **Missing**                |
| **Brand wordmark**            | "persona" logotype, vector                       | `brand/logo/persona-wordmark.svg` pending                              | **Missing**                |
| **App icon**                  | Mark on ground, 1024² opaque                     | `brand/icons/app-icon-1024.png` pending; `app.config.js` ready to wire | **Missing**                |
| **Splash**                    | Mark (+ wordmark) on `#0B0B0D`                   | `brand/splash/splash-logo.png` pending; config ready                   | **Missing**                |
| **Favicon (web)**             | Simplified mark                                  | `brand/icons/favicon.png` pending; config ready                        | **Missing**                |
| **Product wordmark**          | Letter-spaced **PERSONA** (approved mockup)      | Implemented (Inter interim); verified on device                        | **Correct** (font interim) |
| **Sparkle (product mark)**    | ✦ on Welcome/in-app (approved mockup)            | Implemented                                                            | **Correct**                |
| **Brand colors**              | Approved palette                                 | Tokens; mirrored in `brand/colors.md`                                  | **Correct**\*              |
| **Gradients**                 | Gold + iridescent CTA                            | Tokens; verified on device                                             | **Correct**\*              |
| **Typography**                | **Satoshi**                                      | **Inter** interim (approved)                                           | **Placeholder**            |
| **Icons (UI)**                | Thin-line set                                    | **Lucide** interim (approved); verified                                | **Correct**\*              |
| **Welcome**                   | Approved mockup 1                                | Sparkle + PERSONA + ivory pill; verified on device                     | **Correct**                |
| **Onboarding**                | Goals / style / upload                           | Built; Inter + placeholder style imagery                               | **Placeholder**            |
| **Navigation**                | Bottom shell (Home·Wardrobe·＋·Insights·Profile) | Built; Lucide; verified on device                                      | **Correct**\*              |
| **Home hero**                 | Hero + outfit photography                        | Layout built; `ImagePlaceholder` (no photography)                      | **Placeholder**            |
| **Collection**                | Grid + garment photography                       | Layout + live API; `ImagePlaceholder` tiles                            | **Placeholder**            |
| **Buttons**                   | Ivory pill · iridescent CTA · ghost              | Fixed 2026-07-19; verified on device                                   | **Correct**                |
| **Motion**                    | [Motion 0004](./0004-motion.md)                  | Implemented                                                            | **Correct**                |

\* Matches an **approved decision** (tokens locked; Lucide/Inter interim). Open
confirmations from 0001 §4: exact hex/gradient vs. source, and Satoshi.

## Required files → exact destinations

Design delivers into `brand/` (see each folder README for full specs):

| Required file                       | Destination path                  | Consumed by                                 |
| ----------------------------------- | --------------------------------- | ------------------------------------------- |
| `persona-mark.svg` (+ mono)         | `brand/logo/persona-mark.svg`     | brand source; master for icon/splash        |
| `persona-wordmark.svg`              | `brand/logo/persona-wordmark.svg` | brand source                                |
| `logo-horizontal.svg`               | `brand/logo/logo-horizontal.svg`  | marketing                                   |
| `logo-stacked.svg`                  | `brand/logo/logo-stacked.svg`     | marketing / splash master                   |
| `app-icon-1024.png` (1024², opaque) | `brand/icons/app-icon-1024.png`   | `app.config.js` → `expo.icon`               |
| `adaptive-icon.png` (1024², α)      | `brand/icons/adaptive-icon.png`   | `expo.android.adaptiveIcon.foregroundImage` |
| `favicon.png` (48²)                 | `brand/icons/favicon.png`         | `expo.web.favicon`                          |
| `splash-logo.png` (α, ~2048²)       | `brand/splash/splash-logo.png`    | `expo.splash.image`                         |
| Satoshi `*.otf` (+ license)         | (font pipeline — separate)        | `expo-font` + token `family` map            |
| Outfit/garment photography          | (image strategy — separate)       | Home hero, collection, outfit detail        |

## Remaining integration work (once files land)

1. Validate each file (icon 1024²/opaque, splash transparent, SVGs parse).
2. No code change needed for icon/splash/favicon — `app.config.js` auto-wires
   them. Confirm the **out-of-root path** resolves in `expo prebuild`; if not,
   relocate the four PNGs to `apps/mobile/assets/` and repoint `BRAND_DIR`.
3. **Re-verify icon + splash on the booted simulator** (screenshot).
4. Reconcile `brand/colors.md` + `typography.md` against tokens; flag deltas.
5. Satoshi + photography are separate tracks (their own gaps).
6. Flip statuses (App icon / Splash / Favicon → Correct) and **rerun this audit**.

## Outcome

- **Scaffolding:** `brand/` kit + `app.config.js` consumption path in place and
  verified inert while assets are absent.
- **Screens changed:** none — no UI/navigation/branding behavior altered
  (per instruction; production assets not yet present).
- **Blocked on delivery:** app icon, splash, favicon, brand logo/wordmark SVGs
  (+ Satoshi, photography on their own tracks).
