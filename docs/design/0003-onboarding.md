# Design 0003 — Onboarding

Status: **Implemented (welcome + 3 steps)** · Date: 2026-07-17
The approved onboarding flow (mockups 1–3/5) plus the roadmap-aligned ending
(upload a loved outfit). Dark ground, generous spacing, ivory primary pills,
Lucide line icons, Inter (interim). Screens live in
`apps/mobile/src/screens/onboarding`.

Flow: **Welcome → Goals (1/5) → Style (2/5) → Upload a loved outfit (3/5) → Home.**
Steps 4–5 are reserved in the counter for the remaining onboarding data
(pending the approved design for those screens — not invented here).

---

## Welcome (mockup 1)

- **Layout:** centred sparkle → letter-spaced `PERSONA` wordmark (weight light,
  tracking 8) → two-line tagline; bottom actions = ivory "Get Started" pill +
  "I already have an account" text link. Soft champagne radial glow behind the
  wordmark.
- **Spacing:** 24px page padding; `xl` top/bottom safe insets; `lg` gap between
  actions.
- **Interactions:** Get Started → Goals; sign-in → Home (auth flow lands later).
- **Pending:** the face-mark logo replaces the sparkle when the SVG arrives.

## Goals — "Let's get to know you" (1/5)

- **Layout:** header (back + 1/5) → title (display 26) + subtitle → 140px
  progress bar → section prompt "What are you trying to become?" + hint → list of
  six `OptionRow`s → sticky "Next" pill.
- **Behaviour:** **multi-select** ("choose all that resonate"); at least one
  pre-selected. Icons per goal (Sparkles, Briefcase, Heart, Minimize2, Flame,
  Compass). List scrolls; footer button is fixed.
- **State:** selected ids held locally; passed forward on Next (lifted into shared
  onboarding state when wired to the API).

## Style — "Which style feels most like you?" (2/5)

- **Layout:** header → centred title + "Swipe to choose" → full-width paged
  carousel of style cards → footer row **Skip · ♥ · Next**.
- **Behaviour:** horizontal **paging** (`pagingEnabled`) tracks the current card;
  the heart likes/unlikes the current style (fills gold). Skip and Next both
  advance; liked styles pass forward.
- **Cards:** `ImagePlaceholder` panel with the style name + description overlaid —
  curated placeholder until the style imagery is provided.
- **Deferred:** true Tinder-style swipe-to-decide needs a gesture/animation lib
  (`react-native-gesture-handler`/`reanimated`, currently incompatible with the
  pinned RN); paging is the faithful interim interaction. Raised in Design
  Review 0001.

## Upload a loved outfit (3/5)

- **Layout:** header → centred title + subtitle → dashed upload target
  (UploadCloud + "Tap to upload" + "or drag and drop" + "PNG, JPG up to 10MB") →
  footer **Skip · Next(pill)**. Once picked, the target swaps to a placeholder
  preview + "Tap to change".
- **Behaviour:** this is the roadmap-aligned final step (the loved outfit seeds
  style preferences). Tapping the target currently toggles the picked state; the
  real image picker + upload wire in the **Upload flow** item (`expo-image-picker`
  to be approved). Skip and Next → Home.

## Cross-cutting

- **Progress:** the 1–5 counter + bar are consistent; steps 4–5 await their
  approved designs.
- **Persistence:** answers are local to the flow for now; they lift into shared
  state + the Users/Profile + Consent APIs when onboarding is wired to the
  backend (a separate, tracked task).
- **Analytics:** the flow maps onto the onboarding events in
  [validation/0002](../validation/0002-wardrobe-analytics-events.md)
  (`onboarding_started` → `onboarding_step_completed` → `onboarding_completed`).
