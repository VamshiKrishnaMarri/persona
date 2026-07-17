# Design 0006 — Component Library (`@persona/ui`)

Status: **Established** · Date: 2026-07-17
The shared design system. Screens are **thin composition layers** that assemble
these; UI is not defined locally. `@persona/ui` is consumed as source (no build
step) and owns the theme, layout primitives, and components. If a UI pattern
appears twice, it is extracted here.

Structure: `packages/ui/src/{theme, layout, components}` → single barrel
(`index.ts`). RN peer deps: `expo-linear-gradient`, `lucide-react-native`,
`react-native-svg` (provided by the mobile app).

---

## Theme (`theme/tokens.ts`)

| Token        | Purpose                                                            |
| ------------ | ------------------------------------------------------------------ |
| `colors`     | Grounds, ivory text tiers, champagne-gold, mauve, semantic aliases |
| `gradients`  | `gold`, `iridescent` (CTAs), `surface` (placeholders)              |
| `spacing`    | 8-pt grid                                                          |
| `radius`     | `sm/md/lg/full`                                                    |
| `elevation`  | `none/sm/md/lg` shadow presets                                     |
| `typography` | Inter family map, size scale, weights, wordmark tracking           |
| `motion`     | Durations + easing control points (see [0004](./0004-motion.md))   |

## Layout primitives (`layout/`)

| Component   | Purpose                     | Consumers   | Planned reuse     |
| ----------- | --------------------------- | ----------- | ----------------- |
| `Row`       | Horizontal flex + token gap | (available) | all screens       |
| `Column`    | Vertical flex + token gap   | (available) | all screens       |
| `Stack`     | Column with a default gap   | (available) | forms, lists      |
| `Spacer`    | Fixed or flexible spacer    | (available) | toolbars, footers |
| `Container` | Page padding wrapper        | (available) | every screen      |

## Components (`components/`)

| Component             | Purpose                                          | Current consumers                         | Planned reuse                    |
| --------------------- | ------------------------------------------------ | ----------------------------------------- | -------------------------------- |
| `AppText`             | Typographic primitive (weight→family, tone→tier) | every screen                              | everywhere                       |
| `SectionHeader`       | Section title + trailing slot                    | Home                                      | detail, insights, profile        |
| `Badge`               | Small pill label                                 | Home (persona chip)                       | status, counts, confidence label |
| `Button`              | Ivory primary pill + ghost                       | welcome, goals, upload, home, error state | every flow                       |
| `GradientButton`      | Iridescent affirmative CTA                       | Home                                      | feedback, "I wore this", verify  |
| `IconButton`          | Circular icon action (ghost/solid/overlay)       | Home, collection, tab ＋                  | headers, tiles, overlays         |
| `Chip` / `FilterChip` | Selectable pill / filter                         | wardrobe filters                          | insights filters, tags           |
| `OptionRow`           | Selectable row + check                           | onboarding goals                          | settings, multi-select           |
| `SearchBar`           | Search field w/ icon                             | collection                                | any search surface               |
| `TextField`           | Labelled input                                   | (available)                               | edit garment, profile, auth      |
| `Screen`              | Full-bleed ground + padding                      | (available)                               | every screen (migrating)         |
| `Card`                | Dark rounded surface                             | (available)                               | detail, insights, lists          |
| `HeroCard`            | Large media + overlay slot                       | Home                                      | outfit detail, today's pick      |
| `ImagePlaceholder`    | Curated image stand-in                           | Home, tiles, onboarding                   | until real imagery lands         |
| `Avatar`              | Circular initials/image                          | (available)                               | profile, headers                 |
| `Skeleton`            | Loading placeholder block                        | collection                                | all loading states               |
| `LoadingState`        | Centred generic loading                          | (available)                               | detail, insights                 |
| `EmptyState`          | Sparkle + title + message + action               | collection                                | any empty list                   |
| `ErrorState`          | Title + message + retry                          | collection                                | every fetch surface              |
| `ProgressStepper`     | Segmented step progress                          | onboarding goals                          | analysis stages, multi-step      |
| `TopBar`              | Back + title + trailing                          | onboarding (goals/style/upload)           | detail, edit, settings           |
| `BottomNavigation`    | Tab bar (presentational; ＋ center)              | app TabBar adapter                        | the app shell                    |
| `Modal`               | Centred dialog                                   | (available)                               | confirms, pickers                |
| `BottomSheet`         | Bottom sheet + grabber                           | (available)                               | actions, filters, verify         |

"(available)" = built and ready; its first screen consumer arrives with an
upcoming slice (detail/edit, insights, profile, upload, AI review).

`ImagePlaceholder` also accepts a `uri` to show a real photo (used by the capture
photo slots) — the curated gradient is the fallback.

## Patterns (`patterns/`)

Composed, reusable UX (larger than a primitive). Extracted here when a UX recurs.

| Pattern          | Purpose                                     | Current consumers | Planned reuse              |
| ---------------- | ------------------------------------------- | ----------------- | -------------------------- |
| `StagedProgress` | Animated staged stepper (ADR 0011 analysis) | Garment Capture   | any multi-stage async task |

## Rules

- **No local UI in screens.** `apps/mobile/src/components/ui` was removed; screens
  and feature components import from `@persona/ui` only.
- **Extract on second use.** The favourite/save heart appears on Home + garment
  tiles; if a third consumer appears it becomes a shared `FavoriteButton`.
- **Feature components** (`GarmentTile`, `FilterChips`) compose shared primitives
  for a feature; they live with the feature, not in `@persona/ui`.
- **Navigation-agnostic.** `BottomNavigation`/`TopBar` are presentational; the app
  adapts React Navigation to them.

## Follow-ups

- Migrate remaining raw `View`/`ScrollView` screen scaffolds onto `Screen` +
  layout primitives as screens are revisited.
- Replace the two inline favourite hearts with a shared component if a third use
  appears.
- Satoshi swaps in for Inter (family map only) when the font ships.
