// @persona/eslint-config
//
// Three composable flat-config arrays. The root eslint.config.mjs scopes each
// to the correct paths. Rules encode the Engineering Constitution: strict
// TypeScript and an explicit ban on `any`.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';

/**
 * Baseline applied to every TypeScript file in the repo.
 * @type {import('eslint').Linter.Config[]}
 */
export const base = [
  js.configs.recommended,
  ...tseslint.configs.strict,
  ...tseslint.configs.stylistic,
  prettier,
  {
    rules: {
      // TypeScript's compiler resolves identifiers; core `no-undef` only adds
      // false positives on ambient globals (Jest, DOM, etc.). Recommended off
      // for TS by typescript-eslint.
      'no-undef': 'off',
      // Constitution principle #7: never use `any`.
      '@typescript-eslint/no-explicit-any': 'error',
      // Unused code is dead weight; allow intentional `_` placeholders.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
];

/**
 * Node-side runtime (NestJS API, compiled packages).
 * @type {import('eslint').Linter.Config[]}
 */
export const node = [
  {
    languageOptions: {
      globals: { ...globals.node },
    },
  },
];

/**
 * React Native / Expo surfaces (mobile app, ui package).
 * @type {import('eslint').Linter.Config[]}
 */
export const reactNative = [
  {
    plugins: { react, 'react-hooks': reactHooks },
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: { react: { version: 'detect' } },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
    },
  },
];

export default base;
