# Validation 0005 — Mobile Runtime Checklist

Status: **For tester** · Date: 2026-07-17
Follow this while running the app on a simulator (see
[GETTING_STARTED.md](../../GETTING_STARTED.md)). Tick each item; note any failure
with a screenshot + repro. This is the acceptance gate before the next slice.

**Preconditions**

- App started (`pnpm --filter @persona/mobile dev`, then `i` or `a`).
- **Without a backend** you can validate Welcome, Onboarding, Navigation, Home,
  Theme, Fonts, Icons, Animations.
- **With the backend** (`pnpm --filter @persona/api dev`) + `EXPO_PUBLIC_DEV_TOKEN`
  set: validate Wardrobe data + API connectivity. Android emulator must use
  `http://10.0.2.2:3000/api/v1`.

---

## Welcome

- [ ] App opens on the **Welcome** screen (dark ground, warm glow).
- [ ] Sees the ✦ sparkle, letter-spaced **PERSONA** wordmark, tagline.
- [ ] Ivory **Get Started** pill and **I already have an account** link render.
- [ ] Tapping **Get Started** → onboarding step 1; tapping the link → the tab shell.

## Onboarding

- [ ] Step **1/5 Goals**: back chevron + `1/5`, segmented progress, six selectable rows.
- [ ] Selecting/deselecting goals toggles the gold check; multi-select works.
- [ ] **Next** → step **2/5 Style**: horizontal paging between style cards; heart likes the current card; **Skip**/**Next** advance.
- [ ] **3/5 Upload**: dashed target → tapping shows a "picked" preview; **Skip**/**Next** → the tab shell.
- [ ] Back navigation works at each step.

## Navigation

- [ ] Bottom tab bar shows **Home · Wardrobe · ＋ · Insights · Profile** (no "Shop", no "Journey").
- [ ] Active tab is highlighted; switching tabs changes content.
- [ ] The centre **＋** is a raised affordance and opens the **Add a garment** screen.
- [ ] Insights and Profile show honest "design pending" placeholders (expected).

## Home

- [ ] Greeting (time-based) + date; menu + bell icons.
- [ ] **Today's Persona** section with the gold **Minimal Professional** badge.
- [ ] Hero image card with a working **save (heart)** toggle overlay.
- [ ] **Why this works** reasons list; **Suggest another** (ghost) + **Looks good** (iridescent) actions render.

## Wardrobe

- [ ] Opens with a **loading skeleton** grid, then content or an empty/error state.
- [ ] With data: 2-column grid of garment tiles (image, name, ⋯, favourite).
- [ ] Filter chips (All/Tops/Bottoms/Shoes/Outers) re-query; search toggle filters.
- [ ] **Favourite** toggles instantly (optimistic); ⋯ → delete confirm removes instantly.
- [ ] **Pull to refresh** works.

## Theme

- [ ] Dark premium ground throughout; ivory text; champagne-gold accents.
- [ ] Iridescent gradient only on affirmative CTAs.
- [ ] Status bar is light on the dark ground; no unstyled white flashes.

## Fonts

- [ ] Type is **Inter** (not the system default) — headings vs body weights differ.
- [ ] No flash of fallback text on launch (font-gated).

## Icons

- [ ] Lucide line icons render (tab bar, chevrons, heart, search, menu, bell, ＋).
- [ ] Icon stroke weight is thin/consistent; no missing-glyph boxes.

## Animations

- [ ] Press feedback (buttons/rows dim on press).
- [ ] Onboarding paging is smooth; progress advances.
- [ ] Capture: the **staged-progress** stepper advances (Checking → … → Ready) rather than a spinner.

## API connectivity

- [ ] With backend + token: Wardrobe loads real items; favourite/delete persist across a refresh.
- [ ] Capture: pick a photo → uploads → **Analyze** → staged progress → "Suggestions ready".
- [ ] Without token: Wardrobe shows **Sign in to see your wardrobe** (not a crash).

## Error handling

- [ ] Backend stopped → Wardrobe shows **Couldn't load** + **Try again** (retry works when backend returns).
- [ ] Denying camera/photos permission in Capture shows an inline message, no crash.
- [ ] A failed photo upload shows a **Retry** on the slot; retry succeeds.
- [ ] Analysis failure keeps photos and offers **Try again** / **Back to photos**.

---

**Result:** ☐ Pass ☐ Pass with notes ☐ Fail. Log issues; blocking runtime bugs
are fixed before the Garment Capture slice is accepted.
