# 0008 — Design System

Status: Living document · Milestone: M0 (Engineering Foundation)

> **Superseded direction (2026-07-17).** The approved mockups + brand guide make
> the visual language a **premium dark, fashion-forward** aesthetic. The active
> source of truth is the Design Review
> [design/0001-mobile-design-implementation.md](./design/0001-mobile-design-implementation.md)
> and the `@persona/ui` tokens it seeds. The M0 direction below is retained for
> history; where the two differ, the Design Review wins.

Persona's visual system is deliberately a **technology-company** aesthetic —
premium, minimal, high-whitespace — never a fashion marketplace. This document
defines the aesthetic, the token scale, and how tokens flow into the app.

## Aesthetic

Reference points: **Apple, Linear, Nothing, Arc, Anthropic.** Calm, confident,
typographic, generous whitespace, one restrained accent. The product is an
intelligent companion, so it should feel like a well-made instrument, not a
catalog.

What this explicitly rules out: bright multi-color palettes, product-grid
density, promotional badges, gradients-for-decoration, and anything that reads
as e-commerce. Persona is not a store and must never look like one (see
[0002](./0002-product.md) non-goals).

## Palette

Three colors carry the system: a near-black, a warm ivory canvas, and a single
warm-bronze accent.

| Role                  | Name        | Hex       |
| --------------------- | ----------- | --------- |
| Ink / on-surface      | Black       | `#0A0A0A` |
| Canvas / surface      | Ivory       | `#FBFAF7` |
| Accent (the only one) | Warm Bronze | `#A8763E` |

Bronze is the **single** accent. Using more than one accent color breaks the
system. Color communicates hierarchy and state through the ink/ivory contrast
and whitespace, not through a rainbow.

## Tokens are the single source of truth

All design decisions are encoded as tokens in
`packages/ui/src/tokens.ts`. This file is the **single source of truth** for the
visual system. Components in `@persona/ui` consume it directly; the mobile app's
NativeWind/Tailwind theme **mirrors** it (see "Mirroring" below).

### Full token scale

```ts
// packages/ui/src/tokens.ts

export const colors = {
  black: { 900: '#0A0A0A', 700: '#1A1A1A', 500: '#3D3D3D' },
  ivory: { 100: '#FBFAF7', 200: '#F5F2EC', 300: '#EBE7DE' },
  bronze: { 600: '#8C5E33', 500: '#A8763E', 400: '#C29A6B' },
  // Semantic aliases resolved from the palette above:
  surface: '#FBFAF7',
  onSurface: '#0A0A0A',
  accent: '#A8763E',
  muted: '#3D3D3D',
} as const;

// 8pt spacing grid
export const spacing = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 48,
  '3xl': 64,
} as const;

// Corner radii — default surfaces use 20px
export const radius = { sm: 8, md: 12, lg: 20, full: 9999 } as const;

// Geist typography ramp
export const typography = {
  fontFamily: 'Geist',
  size: { caption: 13, body: 16, title: 22, display: 34 },
  weight: { regular: '400', medium: '500', semibold: '600' },
} as const;

export const tokens = { colors, spacing, radius, typography } as const;
export type Tokens = typeof tokens;
```

#### Color scale

Each family has three steps so components have room for hierarchy and state
without introducing new hues:

- **black** — `900 #0A0A0A` (ink), `700 #1A1A1A`, `500 #3D3D3D` (muted text).
- **ivory** — `100 #FBFAF7` (canvas), `200 #F5F2EC`, `300 #EBE7DE` (subtle
  dividers/surfaces).
- **bronze** — `600 #8C5E33`, `500 #A8763E` (accent), `400 #C29A6B`.
- Semantic aliases (`surface`, `onSurface`, `accent`, `muted`) are what most
  components should reference, so intent is expressed rather than raw hex.

#### Spacing — 8pt grid

An 8-point grid (`xs 4` is the half-step) keeps rhythm consistent. Layout spacing
uses these tokens, never arbitrary pixel values.

#### Radius

`sm 8`, `md 12`, `lg 20`, `full 9999`. **20px (`lg`) is the default** surface
radius — it is the signature of the design language. Mirrored into Tailwind as
`borderRadius.xl = 20px`.

#### Typography — Geist ramp

**Geist** is the product typeface. Four sizes (`caption 13`, `body 16`,
`title 22`, `display 34`) and three weights (`regular 400`, `medium 500`,
`semibold 600`). The ramp is intentionally small; hierarchy comes from size,
weight, and space, not from many type styles.

## Component primitives

`@persona/ui` ships the primitives that apply the tokens so screens never
hard-code visual values:

- **`Screen`** — the full-bleed base container: ivory canvas
  (`colors.surface`) and standard horizontal page padding (`spacing.lg`).
  Free of business logic.
- **`Heading`** — the display/title type primitive.

Primitives are presentational and feature-agnostic. Feature-specific components
live in the app; a broadly reusable one graduates into `@persona/ui`.

## Mirroring into NativeWind / Tailwind

The mobile app styles with NativeWind, so the theme in
`apps/mobile/tailwind.config.js` mirrors the tokens:

```js
theme: {
  extend: {
    colors:       { ink: '#0A0A0A', ivory: '#FBFAF7', bronze: '#A8763E' },
    borderRadius: { xl: '20px' },
    fontFamily:   { sans: ['Geist', 'System'] },
  },
}
```

- The Tailwind values are **inlined** because `tailwind.config.js` is plain
  Node/CJS and cannot import the TypeScript token module. This inlining is the
  one accepted duplication.
- The Tailwind theme mirrors a **curated subset** — the semantic aliases screens
  reach for by name — **not** every token. Today that subset is exactly:
  `ink` ← `colors.black.900`, `ivory` ← `colors.ivory.100`,
  `bronze` ← `colors.accent`, `borderRadius.xl` ← `radius.lg` (20px), and the
  Geist font family. The full scale (the three-step colour families, the whole
  8pt spacing set, `radius.sm/md/full`, the type ramp) is consumed **directly
  from `tokens.ts` via `@persona/ui` primitives**, never through Tailwind.
- `tokens.ts` remains the single source of truth. When a mirrored token changes
  there, its Tailwind alias is updated in the same change, and the mismatch is
  caught in review. Reviewers must keep the deliberate **name shifts** in mind
  (`black` → `ink`, `radius.lg` → `borderRadius.xl`).
- A future task may **generate** the Tailwind theme from `tokens.ts` at build
  time, removing the hand-maintained subset entirely (tracked as debt T2 in the
  [M1 review](./reviews/0001-m1-architecture-review.md)).
- Tailwind's `content` includes `../../packages/ui/src`, so classes used inside
  UI components are compiled into the app.

The rule: **`tokens.ts` is the one origin.** `@persona/ui` consumes it directly;
NativeWind mirrors a named subset for `className` styling in screens.
