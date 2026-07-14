/**
 * Tailwind/NativeWind theme.
 *
 * The palette below mirrors @persona/ui `tokens.ts`, which remains the single
 * source of truth (see docs/0008-design-system.md). We inline the values here
 * because this config is plain Node/CJS and cannot import the TS token module.
 * @type {import('tailwindcss').Config}
 */
module.exports = {
  content: ['./index.ts', './src/**/*.{ts,tsx}', '../../packages/ui/src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        ink: '#0A0A0A',
        ivory: '#FBFAF7',
        bronze: '#A8763E',
      },
      borderRadius: {
        xl: '20px',
      },
      fontFamily: {
        sans: ['Geist', 'System'],
      },
    },
  },
  plugins: [],
};
