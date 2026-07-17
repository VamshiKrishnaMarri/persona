/**
 * Persona Design Tokens — the single source of truth for the visual system.
 *
 * The approved visual language (mockups + brand guide, 2026-07-17) is a
 * **premium, dark, fashion-forward** aesthetic: near-black grounds, an ivory
 * canvas for type, a champagne-gold accent (the brand mark), and a soft
 * iridescent gradient for confirming/affirmative actions. See the Design Review
 * `docs/design/0001-mobile-design-implementation.md` (which supersedes the
 * earlier light "tech-company" direction in docs/0008-design-system.md) and
 * seeds the NativeWind/Tailwind theme in the mobile app.
 */

/** Core palette. Near-black grounds, ivory type, champagne-gold accent. */
export const colors = {
  /** Grounds and elevations (dark canvas). */
  black: {
    900: '#0B0B0D', // app ground
    800: '#141416', // card surface
    700: '#1B1B1F', // elevated surface
    600: '#26262B', // hairline / border
    500: '#3A3A40', // disabled / faint
  },
  /** Ivory type + light surfaces (e.g. the primary pill button). */
  ivory: {
    100: '#F5F3EE',
    200: '#E7E3DA',
    300: '#CFCABD',
  },
  /** Champagne-gold accent — the brand mark and highlights. */
  gold: {
    700: '#8C5E33',
    600: '#A8763E',
    500: '#C9A25E',
    400: '#DEBE84',
    300: '#E8CC8E',
  },
  /** Muted mauve, used sparingly (persona chips, accents). */
  mauve: {
    500: '#8B7A9B',
    400: '#A98BB0',
  },
  /** Text tiers on the dark ground. */
  text: {
    primary: '#F5F3EE',
    secondary: '#A7A39B',
    tertiary: '#6E6A62',
    onLight: '#0B0B0D', // text on the ivory pill button
  },
  /** Gradient stops (consumed by a gradient primitive when one lands). */
  gradient: {
    /** Warm brand gradient (logo / glow). */
    gold: ['#E8CC8E', '#C9A25E', '#A8763E'],
    /** Soft iridescent — affirmative CTAs ("Looks Good", "I Wore This"). */
    iridescent: ['#C9B7E8', '#E9C4D6', '#EAD9C2'],
  },
  /** Semantic aliases resolved from the palette above. */
  surface: '#0B0B0D',
  surfaceElevated: '#141416',
  onSurface: '#F5F3EE',
  accent: '#C9A25E',
  muted: '#6E6A62',
  border: '#26262B',
} as const;

/** 8pt spacing grid. */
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

/** Corner radii. Cards use 20px; pills/CTAs are fully rounded. */
export const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  full: 9999,
} as const;

/**
 * Typography scale. Satoshi is the approved product typeface; **Inter** is the
 * approved interim face (bundled via `@expo-google-fonts/inter`) until Satoshi
 * is available. `family` maps each weight to the concrete loaded font — RN
 * selects a face by family name, not `fontWeight`, so components reference these.
 */
export const typography = {
  fontFamily: 'Inter',
  family: {
    light: 'Inter_300Light',
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
  },
  size: {
    caption: 13,
    body: 16,
    title: 22,
    display: 34,
  },
  weight: {
    light: '300',
    regular: '400',
    medium: '500',
    semibold: '600',
  },
  /** Wordmark spacing — the letter-spaced "P E R S O N A" lockup. */
  tracking: {
    wordmark: 8,
    label: 1.5,
  },
} as const;

/**
 * Motion tokens — durations (ms) + easing control points. Motion is calm and
 * purposeful (see docs/design/0004-motion.md). Easings are cubic-bezier control
 * points for `Easing.bezier(...)`; components must animate through these, never
 * ad-hoc values, so motion stays consistent.
 */
export const motion = {
  duration: {
    instant: 100,
    fast: 160,
    base: 220,
    slow: 320,
    entrance: 420,
  },
  easing: {
    /** Standard ease — most transitions. */
    standard: [0.2, 0, 0, 1],
    /** Decelerate — elements entering the screen. */
    decelerate: [0, 0, 0, 1],
    /** Emphasized — hero / affirmative moments. */
    emphasized: [0.2, 0.7, 0.2, 1],
  },
} as const;

export const tokens = { colors, spacing, radius, typography, motion } as const;

export type Tokens = typeof tokens;
