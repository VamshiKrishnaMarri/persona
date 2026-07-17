# Design 0001 — Mobile Design Implementation (approved mockups)

Status: **Design Review — in progress** · Date: 2026-07-17
Scope: faithfully implement the approved Persona logo, branding, and UI mockups
in the React Native app. Implementation, **not redesign**. This review records
the extracted design system, the confirmed deviations, the **asset gaps that
block exact fidelity**, and the screen-by-screen plan.

> The approved mockups are the **visual source of truth**. This review (and the
> `@persona/ui` tokens it seeds) **supersedes** the earlier light "tech-company"
> direction in [0008](../0008-design-system.md) — a deliberate, recorded change,
> not a silent one.

---

## 1. Design language (approved)

Premium, **dark**, fashion-forward: near-black grounds, ivory type, a
champagne-gold brand accent, and a soft iridescent gradient reserved for
affirmative actions ("Looks Good", "I Wore This", "Save Feedback"). Generous
spacing, fully-rounded pills, 20px cards, thin-line icons.

## 2. Extracted design system (implemented in `@persona/ui` tokens)

Values **sampled from the mockups** — confirm against the source file (see gaps).

| Token group             | Values                                                                    |
| ----------------------- | ------------------------------------------------------------------------- |
| Grounds                 | ground `#0B0B0D` · card `#141416` · elevated `#1B1B1F` · border `#26262B` |
| Type (ivory)            | primary `#F5F3EE` · secondary `#A7A39B` · tertiary `#6E6A62`              |
| Accent (champagne-gold) | `#8C5E33` → `#A8763E` → `#C9A25E` → `#DEBE84` → `#E8CC8E`                 |
| Iridescent CTA          | `#C9B7E8` → `#E9C4D6` → `#EAD9C2`                                         |
| Radii                   | card 20 · pill/full · sm 8 · md 12                                        |
| Spacing                 | 8-pt grid (4/8/16/24/32/48/64)                                            |
| Type scale              | caption 13 · body 16 · title 22 · display 34; weights 300–600             |

Components seen in the mockups (to build as `@persona/ui` primitives): primary
pill (ivory), iridescent CTA pill, dark card, chip/segmented control, list row,
bottom tab bar, staged-progress indicator, confidence label, feedback dial.

## 3. Approved deviations (confirmed)

| #   | Deviation                                                              | Implementation                                                                                                                                                                        |
| --- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Shop → "+"** in the bottom nav                                       | Tab bar exposes Home · Wardrobe · **＋ (add garment)** · Journey · Profile; the centre "+" opens the add-garment flow.                                                                |
| 2   | **Roadmap-aligned onboarding** ending with "upload a favourite outfit" | 5-step flow; step 3 = upload a loved outfit (matches mockup 3) feeding style preferences.                                                                                             |
| 3   | **Analysis as staged progress** (not a spinner)                        | Surfaces the real pipeline stages — quality → detecting → extracting → normalising → ready (ADR 0011) — as an ordered progress UI.                                                    |
| 4   | **Distinguish AI suggestions from verified data**                      | Suggested fields render with an "AI suggested" treatment (champagne edge + label); once the person verifies, they become plain verified values (ADR 0011: `aiMetadata` vs canonical). |
| 5   | **Confidence as user-friendly labels**                                 | Map confidence bands to words — high → "Confident", medium → "Fairly sure", low → "Best guess" — never a percentage.                                                                  |

## 4. Asset gaps — Design-Review blockers (need input before exact fidelity)

Per the brief, these are **raised rather than improvised**:

1. **Official logo vector** — the "P + profile + loop" mark as SVG/PDF (mono +
   gold variants) + the app-icon assets. I will **not** trace the raster (that
   would be a redesign). The welcome screen currently uses the letter-spaced
   wordmark + a sparkle placeholder, matching mockup 1; the face-mark slots in
   when provided.
2. **Satoshi font files + license** — needed to bundle via `expo-font`. Until
   then the type falls back to the system face (tracking/scale already match).
3. **Product / outfit photography** — the mockups show real garment flat-lays.
   Need the image set (or a sourcing/placeholder strategy) for Home "Today's
   Persona", the collection grid, and outfit detail.
4. **Icon set** — the exact thin-line family (home, hanger, bag, chart, person,
   heart, sparkle, smiley). Confirm the library/licence (e.g. a Satoshi-adjacent
   line set) so icons match rather than approximate.
5. **Exact hex + gradient specs** — confirm the sampled palette and the
   iridescent/gold gradient stops + directions against the design source.
6. **Gradient rendering** — the glows and iridescent CTAs need
   `expo-linear-gradient` (a platform-necessary dependency); approve adding it.

## 5. Screen plan (mapped to the roadmap)

| Screen (mockup)                                    | Plan                                            | Blocked by                     |
| -------------------------------------------------- | ----------------------------------------------- | ------------------------------ |
| Welcome (1)                                        | ✅ implemented (wordmark + sparkle placeholder) | logo vector (mark), Satoshi    |
| Onboarding 1–3 (goals, style swipe, upload outfit) | build next; deviation #2                        | Satoshi, imagery (style cards) |
| Home · Today's Persona                             | build after tabs                                | imagery, icons                 |
| My Collection (grid)                               | build with Wardrobe API (Slice 3)               | imagery, icons                 |
| Today's Pick / outfit detail                       | build with recommendations (later sprint)       | imagery, icons                 |
| Feedback ("How did this outfit feel?")             | build with feedback (later sprint)              | icons, gradient                |
| Bottom tab shell (deviation #1)                    | build with Home                                 | icons                          |

CRUD data for the collection is already available (Slice 3 Wardrobe API); the
analysis staged-progress + suggestion/verified distinction map directly onto the
Slice-4 pipeline (ADR 0011).

## 6. Implemented in this pass

- `@persona/ui` **design tokens** rewritten to the approved dark premium palette
  (grounds, ivory type tiers, champagne-gold, iridescent + gold gradients, radii,
  tracking) + the NativeWind/Tailwind mirror.
- **Welcome screen** (mockup 1) faithfully: dark ground + warm glow, letter-spaced
  PERSONA wordmark under a champagne sparkle, tagline, ivory primary pill,
  sign-in link. Wired as the app entry route.
- Status bar → light; base surfaces → dark.

## 7. Fidelity note

Everything above is derivable from the mockups without improvising. The remaining
screens depend on the §4 assets; per the brief they are **not** approximated —
they are planned here and built once the assets (or explicit placeholder
approval) are provided.

## 8. Roadmap adjustments (2026-07-17)

- **Journey → Insights** in the bottom navigation. The tab set is now
  **Home · Wardrobe · ＋ · Insights · Profile** (Shop→＋, Journey→Insights).
- **Home is Persona's primary conversation** — a single hero recommendation
  ("Today's Persona") with clear actions (Suggest another / Looks good), not a
  dashboard of cards. Implemented to that intent.
- **Motion** is now specified in [0004-motion.md](./0004-motion.md); all screens
  animate through the `@persona/ui` `motion` tokens.

### New Design-Review blockers (no approved design yet)

- **Insights screen** — new per this adjustment; no mockup exists. Placeholder in
  the shell until a design is provided.
- **Profile screen** — appears in the nav but has no screen mockup. Placeholder
  until a design is provided.
- **Home hero data** — the persona label, outfit, and "why this works" reasons
  are AI/recommendation output (a later sprint); the layout is faithful with
  clearly-placeholder content until that engine lands.
- **Garment detail + Edit screens** — no approved mockup. The Wardrobe slice
  ships collection + favourite + delete (all expressible from the mockup + native
  patterns); details/edit are **not invented**. Data hooks are ready.
- **Live auth (mobile)** — the Slice-3 API is JWT-guarded and there is no login
  slice yet; the token store is wired (dev token via `EXPO_PUBLIC_DEV_TOKEN`),
  and unauthenticated renders a sign-in prompt. A login slice is the prerequisite
  for live data on device.
- **Server-side search + pagination** — the wardrobe list API has no text-search
  param; search is client-side over the loaded page. A search/pagination API
  enhancement is tracked.

## 9. Implementation status

| Area                                                             | State                              |
| ---------------------------------------------------------------- | ---------------------------------- |
| Design tokens (dark premium + gold/iridescent + motion)          | ✅ locked (`@persona/ui`)          |
| Primitives (buttons, rows, progress, header, placeholder, type)  | ✅                                 |
| Onboarding (welcome + goals + style + upload)                    | ✅ mockups 1–3/5                   |
| Bottom-nav shell (Home · Wardrobe · ＋ · Insights · Profile)     | ✅                                 |
| Home ("Today's Persona" hero conversation)                       | ✅ layout; data pending            |
| Wardrobe collection (grid/search/filter/states/favourite/delete) | ✅ live Slice-3 API (auth pending) |
| Garment detail · Edit                                            | ⚠ blocked (no approved design)     |
| Upload flow · AI analysis · Review & Verify                      | planned (build order)              |
| Insights · Profile                                               | ⚠ blocked (no approved design)     |
