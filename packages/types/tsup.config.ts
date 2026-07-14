import { defineConfig } from 'tsup';

// Dual ESM+CJS output so the NestJS API (CommonJS) and Expo/Metro (ESM bundler)
// can both consume this package. See docs/0003-architecture.md → "Packages".
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  treeshake: true,
});
