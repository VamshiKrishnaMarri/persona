/**
 * Persona Design Tokens — the single source of truth for the visual system.
 *
 * The aesthetic is technology-company, not fashion: premium, minimal, high
 * whitespace (Apple / Linear / Arc / Anthropic). These tokens also seed the
 * NativeWind/Tailwind theme in the mobile app (see docs/0008-design-system.md).
 */

/** Core palette. Black + Ivory canvas, Warm Bronze as the single accent. */
export const colors = {
  black: {
    900: '#0A0A0A',
    700: '#1A1A1A',
    500: '#3D3D3D',
  },
  ivory: {
    100: '#FBFAF7',
    200: '#F5F2EC',
    300: '#EBE7DE',
  },
  bronze: {
    600: '#8C5E33',
    500: '#A8763E',
    400: '#C29A6B',
  },
  /** Semantic aliases resolved from the palette above. */
  surface: '#FBFAF7',
  onSurface: '#0A0A0A',
  accent: '#A8763E',
  muted: '#3D3D3D',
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

/** Corner radii. Default surfaces use 20px per the design language. */
export const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  full: 9999,
} as const;

/** Typography scale. Geist is the product typeface. */
export const typography = {
  fontFamily: 'Geist',
  size: {
    caption: 13,
    body: 16,
    title: 22,
    display: 34,
  },
  weight: {
    regular: '400',
    medium: '500',
    semibold: '600',
  },
} as const;

export const tokens = { colors, spacing, radius, typography } as const;

export type Tokens = typeof tokens;
