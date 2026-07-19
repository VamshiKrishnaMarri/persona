# Design 0008 — Design Asset Audit

Status: **Blocking Design Review** · Date: 2026-07-20

Triggered by a runtime-fidelity review: the app is not using the official
Persona logo / splash. This audit records, per asset, the expected asset, the
current implementation, and a compliance status.

## Headline finding

**No official brand-asset source file exists in this repository** — not the
logo, wordmark, app icon, splash, or brand fonts. The Persona logo and branding
were shown as **raster mockups in conversation**, but no integrable source file
(SVG / PNG / OTF) was ever committed. Verified four ways:

| Check                                   | Result                  |
| --------------------------------------- | ----------------------- |
| `git ls-files` (tracked assets)         | none                    |
| filesystem scan (svg/png/jpg/ttf/otf/…) | none                    |
| full git history `--diff-filter=A`      | none ever committed     |
| all branches + stashes                  | only `main`, no stashes |

(The only images on disk are in `apps/mobile/dist/…`, which is **gitignored
`expo export` build output** — content-hashed Inter font/bundle files, not brand
assets.)

Consequently there is **nothing to integrate**: replacing a placeholder requires
an approved source file to replace it _with_. Per the standing rule — and the
policy restated for this task — the raster mockups are **not traced or
recreated**. This matches [design 0001 §4](./0001-mobile-design-implementation.md)
("Asset gaps — Design-Review blockers"), which already recorded every item below
as un-provided.

## Compliance report

Status legend: **Correct** (official asset in use) · **Placeholder** (approved
interim, awaiting source) · **Missing** (nothing in place) · **Incorrect**
(wrong asset in use).

| Asset             | Expected (approved source of truth)                                   | Current implementation                                                                     | Status          |
| ----------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------- |
| **Persona logo**  | "P + profile + loop" face-mark, vector (mono + gold variants)         | ✦ sparkle glyph (`AppText`) on Welcome — explicit placeholder                              | **Placeholder** |
| **Splash screen** | Branded splash (mark on dark ground)                                  | None configured in `app.json` → Expo blank default                                         | **Missing**     |
| **App icon**      | Branded icon (iOS 1024², Android adaptive foreground + bg)            | None in `app.json` → Expo blank default                                                    | **Missing**     |
| **Wordmark**      | "PERSONA" logotype in the brand face                                  | Letter-spaced **Inter** text (tracking 8) — typographic stand-in                           | **Placeholder** |
| **Brand colors**  | Approved palette                                                      | Locked in `@persona/ui` tokens (`#0B0B0D`, `#141416`, `#F5F3EE`, gold, …), used everywhere | **Correct**\*   |
| **Gradients**     | Champagne-gold + iridescent CTA stops                                 | Tokenized (`gradients.iridescent`, gold); verified rendering on device                     | **Correct**\*   |
| **Typography**    | **Satoshi** family (Light/Regular/Medium/Bold)                        | **Inter** via `@expo-google-fonts` (approved interim); scale/tracking match                | **Placeholder** |
| **Icons**         | Thin-line set (home, hanger, bag, chart, person, heart, sparkle)      | **Lucide** (approved interim); verified rendering                                          | **Correct**\*   |
| **Welcome**       | Mockup 1 — mark + wordmark + tagline + ivory pill                     | Built faithfully; sparkle + Inter stand-ins; primary pill fixed 2026-07-19                 | **Placeholder** |
| **Onboarding**    | Goals / style-swipe / upload-outfit                                   | Built; Inter + curated placeholders for style-card imagery                                 | **Placeholder** |
| **Navigation**    | Bottom shell: Home · Wardrobe · ＋ · Insights · Profile               | Built; Lucide icons; matches approved deviations; verified on device                       | **Correct**\*   |
| **Home hero**     | "Today's Persona" hero with outfit photography                        | Layout built; `ImagePlaceholder` gradient (no product photography)                         | **Placeholder** |
| **Collection**    | Wardrobe grid with garment photography                                | Layout + live API built; `ImagePlaceholder` tiles (no imagery)                             | **Placeholder** |
| **Buttons**       | Ivory primary pill · iridescent CTA · ghost                           | Built + fixed 2026-07-19 (were invisible); verified on device                              | **Correct**     |
| **Motion**        | [Motion spec 0004](./0004-motion.md) — staged progress, press, paging | Implemented; press feedback restored in the button fix                                     | **Correct**     |

\* **Correct** = matches an **approved decision** (tokens locked; Lucide/Inter
approved as interim). Two open confirmations remain from 0001 §4: exact hex /
gradient stops vs. the design source, and Satoshi replacing Inter.

## Required source files (to unblock)

Drop-in locations under `apps/mobile/assets/` (create the dir), then wire
`app.json` + the logo component:

1. **Logo / face-mark** — `persona-mark.svg` (+ `-gold`, `-mono` variants).
   Rendered on Welcome via `react-native-svg` in place of the ✦ sparkle.
2. **Wordmark** — if a drawn logotype (not just the word in Satoshi):
   `persona-wordmark.svg`.
3. **App icon** — `icon.png` (1024×1024) + `adaptive-icon.png` (Android
   foreground) + background hex → `app.json` `expo.icon` / `android.adaptiveIcon`.
4. **Splash** — `splash-icon.png` (+ background hex) → `app.json` splash config.
5. **Satoshi fonts** — `Satoshi-Light/Regular/Medium/Bold.otf` (+ license) →
   `expo-font` + token family map.
6. **Product / outfit photography** — image set (or an approved sourcing
   strategy) for Home hero, collection, outfit detail.
7. _(optional)_ confirmed **hex + gradient spec** to lock tokens against the
   source rather than the current sampled values.

Screenshots/mockups do **not** satisfy 1–4: a screenshot is not integrable and
tracing it is a recreation (forbidden).

## Outcome

- **Screens updated with official assets:** none — no source files exist to
  integrate. (No asset code was changed; changing `app.json` to point at
  non-existent files would break the build.)
- **Screens still blocked on official assets:** Welcome (mark, wordmark),
  Onboarding (Satoshi, style imagery), Home hero (photography), Collection
  (photography), and **app-wide**: app icon + splash (branding) and Satoshi
  (typography on every screen).
