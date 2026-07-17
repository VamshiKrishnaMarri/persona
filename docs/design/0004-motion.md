# Design 0004 — Motion

Status: **Living** · Date: 2026-07-17
Motion principles, timings, and interaction patterns for the whole app, so
animation stays consistent as screens are built. Tokens live in `@persona/ui`
(`motion`); components animate **through** them, never with ad-hoc values.

---

## 1. Principles

1. **Calm, not busy.** Persona is a considered, premium companion. Motion
   reassures and directs attention; it never performs. When in doubt, less.
2. **Purposeful.** Every animation answers "what changed, and where did it go?" —
   orienting the user through a transition or confirming an action. No decoration
   for its own sake.
3. **Fast and interruptible.** Nothing blocks input. Durations stay short
   (≤ ~320ms for most transitions); gestures own the finger and never fight it.
4. **One hero moment per screen.** Spend motion where it matters (the Home
   recommendation reveal, an affirmative confirmation) and keep everything else
   quiet.
5. **Accessible.** Honour reduced-motion: replace movement with a simple
   cross-fade or an instant state change, never remove the feedback itself.

## 2. Timing & easing tokens

| Token               | ms  | Use                                 |
| ------------------- | --- | ----------------------------------- |
| `duration.instant`  | 100 | press feedback, tiny state flips    |
| `duration.fast`     | 160 | toggles, chips, tab selection       |
| `duration.base`     | 220 | most transitions, fades, list items |
| `duration.slow`     | 320 | screen/hero transitions             |
| `duration.entrance` | 420 | first-paint hero reveal             |

| Easing       | bezier           | Use                           |
| ------------ | ---------------- | ----------------------------- |
| `standard`   | 0.2, 0, 0, 1     | most in/out transitions       |
| `decelerate` | 0, 0, 0, 1       | elements entering (settle in) |
| `emphasized` | 0.2, 0.7, 0.2, 1 | hero + affirmative moments    |

In React Native: `Easing.bezier(...motion.easing.standard)` with
`Animated`/`withTiming`. Values are references, not suggestions.

## 3. Transitions

- **Screen push (stack):** platform-native horizontal push (onboarding, detail).
  Keep the native gesture-to-go-back.
- **Onboarding steps:** native push; the progress bar animates its fill to the
  new step over `base`/`standard`.
- **App entry (font gate):** hold the dark ground, then cross-fade the first
  screen in over `base` — no spinner (the ground is the loading state).
- **Tabs:** switching is an instant content swap with a `fast` fade; the active
  tab's icon/label transitions colour over `fast`. No horizontal slide.
- **Modals / add-garment (＋):** slide up from the bottom over `slow` +
  `decelerate`; dismiss reverses.
- **Home recommendation reveal:** on load (and on "Suggest Another"), the hero
  card cross-fades + rises ~8px over `entrance` + `emphasized`; the "why this
  works" reasons stagger in ~40ms apart. This is the screen's hero moment.

## 4. Interaction patterns

- **Press feedback:** opacity → 0.85 over `instant` on press-in; restore on
  release. Uniform across buttons, rows, tiles.
- **Selection (chips, goals):** border/fill cross-fade over `fast`; the check
  scales 0.8→1 with `emphasized`.
- **Like (heart):** scale 1→1.15→1 over `fast` + fill cross-fade to gold. A brief,
  singular affirmation.
- **Paging (style carousel):** finger-tracked; snaps with the platform
  decelerator. The active page indicator moves over `fast`.
- **Pull-to-refresh / async fetch:** a slim inline indicator, never a full-screen
  spinner.
- **AI analysis — staged progress (ADR 0011, deviation #3):** the five pipeline
  stages (quality → detecting → extracting → normalising → ready) advance as a
  **stepper**, each step's tick animating in over `base` + `decelerate` as its
  stage completes. This replaces a generic spinner and mirrors the real backend
  stages — progress that means something.
- **Suggested → verified (deviation #4):** when the person accepts an AI field,
  its champagne "suggested" treatment cross-fades to the plain verified style
  over `base` — a visible hand-off from AI to user.
- **Skeletons:** content placeholders use a slow, low-contrast shimmer
  (`slow`, looping) rather than a spinner; respect reduced-motion (static).

## 5. Reduced motion

When the OS "reduce motion" setting is on: drop translation/scale, keep
cross-fades and instant state changes, and disable looping shimmer (show a static
placeholder). Feedback is preserved; movement is removed. Guard every custom
animation with the reduced-motion check.

## 6. Implementation notes

- Simple fades/opacity use RN `Animated` (already available); the pinned RN
  version predates the current Reanimated/gesture-handler line, so heavier
  gesture-driven motion (true swipe-to-decide) is **deferred** and raised in
  [0001 §4](./0001-mobile-design-implementation.md) — not improvised.
- Haptics (light tap on affirmative actions) are a future enhancement via
  `expo-haptics`; noted here so the interaction language anticipates it.
