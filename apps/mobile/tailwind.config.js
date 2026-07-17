/**
 * Tailwind/NativeWind theme.
 *
 * The palette below mirrors @persona/ui `tokens.ts`, which remains the single
 * source of truth (see the Design Review docs/design/0001-mobile-design-implementation.md).
 * We inline the values here because this config is plain Node/CJS and cannot
 * import the TS token module. Approved language: premium dark + champagne-gold.
 * @type {import('tailwindcss').Config}
 */
module.exports = {
  content: ['./index.ts', './src/**/*.{ts,tsx}', '../../packages/ui/src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        ground: '#0B0B0D',
        surface: '#141416',
        elevated: '#1B1B1F',
        border: '#26262B',
        ink: '#0A0A0A',
        ivory: '#F5F3EE',
        muted: '#A7A39B',
        faint: '#6E6A62',
        gold: '#C9A25E',
        champagne: '#DEBE84',
        bronze: '#A8763E',
        mauve: '#A98BB0',
      },
      borderRadius: {
        lg: '20px',
        xl: '20px',
      },
      fontFamily: {
        sans: ['Satoshi', 'System'],
      },
    },
  },
  plugins: [],
};
