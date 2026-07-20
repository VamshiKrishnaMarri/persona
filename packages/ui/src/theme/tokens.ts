/**
 * Persona Design Tokens — the single source of truth for the visual system.
 *
 * Approved visual language (mockups + brand guide, 2026-07-17): premium, dark,
 * fashion-forward. Near-black grounds, ivory type, a champagne-gold accent, and
 * a soft iridescent gradient for affirmative actions. See
 * docs/design/0001-mobile-design-implementation.md. Every component styles
 * through these tokens — never ad-hoc values.
 */

/** Gradient stops (consumed by a gradient primitive / LinearGradient). */
export const gradients = {
  /** Warm brand gradient (logo / glow). */
  gold: ['#E8CC8E', '#C9A25E', '#A8763E'],
  /** Soft iridescent — affirmative CTAs ("Looks Good", "I Wore This"). */
  iridescent: ['#C9B7E8', '#E9C4D6', '#EAD9C2'],
  /** Warm dark panel — image placeholders, hero backdrops. */
  surface: ['#1C1A18', '#141210', '#0E0D0C'],
} as const;

/** Core palette. Near-black grounds, ivory type, champagne-gold accent. */
export const colors = {
  black: {
    900: '#0B0B0D',
    800: '#141416',
    700: '#1B1B1F',
    600: '#26262B',
    500: '#3A3A40',
  },
  ivory: {
    100: '#F5F3EE',
    200: '#E7E3DA',
    300: '#CFCABD',
  },
  gold: {
    700: '#8C5E33',
    600: '#A8763E',
    500: '#C9A25E',
    400: '#DEBE84',
    300: '#E8CC8E',
  },
  mauve: {
    500: '#8B7A9B',
    400: '#A98BB0',
  },
  text: {
    primary: '#F5F3EE',
    secondary: '#A7A39B',
    tertiary: '#6E6A62',
    onLight: '#0B0B0D',
  },
  gradient: gradients,
  surface: '#0B0B0D',
  surfaceElevated: '#141416',
  onSurface: '#F5F3EE',
  accent: '#C9A25E',
  muted: '#6E6A62',
  border: '#26262B',
  /**
   * Functional status colors — muted, desaturated tones chosen to sit inside the
   * luxury palette (never neon/alert-bright). Defined per the brand token spec;
   * see brand/colors.md.
   */
  status: {
    success: '#7FA98B',
    warning: '#E0A94A',
    error: '#CC6F63',
  },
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

/** Shadow / elevation presets (dark UI — subtle, cool shadows). */
export const elevation = {
  none: {},
  sm: {
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  lg: {
    shadowColor: '#000',
    shadowOpacity: 0.38,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
} as const;

/**
 * Typography. Satoshi is the approved face; Inter is the approved interim face
 * (bundled via `@expo-google-fonts/inter`). `family` maps a weight to the
 * concrete loaded font — RN selects a face by family name, not `fontWeight`.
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
  tracking: {
    wordmark: 8,
    label: 1.5,
  },
} as const;

/** Motion — durations (ms) + easing control points. See docs/design/0004-motion.md. */
export const motion = {
  duration: { instant: 100, fast: 160, base: 220, slow: 320, entrance: 420 },
  easing: {
    standard: [0.2, 0, 0, 1],
    decelerate: [0, 0, 0, 1],
    emphasized: [0.2, 0.7, 0.2, 1],
  },
} as const;

export const tokens = {
  colors,
  gradients,
  spacing,
  radius,
  elevation,
  typography,
  motion,
} as const;

export type Tokens = typeof tokens;
