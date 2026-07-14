// Single flat ESLint config for the whole monorepo.
// Rules are composed from @persona/eslint-config and scoped by path/type so
// there is exactly one lint source of truth (see docs/0012-development.md).
import { base, node, reactNative } from '@persona/eslint-config';
import globals from 'globals';

const TS_FILES = ['**/*.{ts,tsx}'];

export default [
  {
    ignores: [
      '**/dist/**',
      '**/build/**',
      '**/.expo/**',
      '**/.turbo/**',
      '**/coverage/**',
      '**/prisma/generated/**',
      '**/node_modules/**',
    ],
  },

  // Node/CommonJS tool configs (babel, metro, tailwind, commitlint). These are
  // plain Node modules, not part of the TypeScript program.
  {
    files: ['**/*.{js,cjs}'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { ...globals.node },
    },
  },

  // TypeScript everywhere (strict, no `any`).
  ...base.map((config) => ({ ...config, files: TS_FILES })),

  // Node-side TypeScript (API + compiled packages).
  ...node.map((config) => ({ ...config, files: ['apps/api/**/*.ts', 'packages/**/*.ts'] })),

  // React Native surfaces (mobile app + ui package).
  ...reactNative.map((config) => ({
    ...config,
    files: ['apps/mobile/**/*.{ts,tsx}', 'packages/ui/**/*.{ts,tsx}'],
  })),

  // NestJS module classes are intentionally empty seams before their slice
  // lands; an empty decorated module is the idiomatic Nest pattern, not a smell.
  {
    files: ['apps/api/**/*.module.ts'],
    rules: { '@typescript-eslint/no-extraneous-class': 'off' },
  },

  // NestJS relies on `emitDecoratorMetadata`: DI-injected classes and
  // class-validator DTOs must be VALUE imports even when they only appear in
  // type positions (constructor params, `@Body()` parameter types). The
  // `consistent-type-imports` rule can't see that runtime usage and would
  // rewrite them to `import type`, eliding the imports and breaking DI and
  // request validation. Per typescript-eslint guidance, the stylistic rule is
  // disabled for the decorator-based backend (docs/0012-development.md).
  {
    files: ['apps/api/**/*.ts'],
    rules: { '@typescript-eslint/consistent-type-imports': 'off' },
  },
];
