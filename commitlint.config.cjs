/**
 * Conventional Commits enforcement.
 * See docs/0012-development.md for the commit message policy.
 *
 * Allowed scopes map to workspaces and cross-cutting concerns so that history
 * stays queryable as the team grows.
 */
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [
      2,
      'always',
      [
        // apps
        'mobile',
        'api',
        // packages
        'ui',
        'shared',
        'types',
        'config',
        'eslint-config',
        'tsconfig',
        // cross-cutting
        'docs',
        'infra',
        'ci',
        'deps',
        'repo',
        'release',
      ],
    ],
    'body-max-line-length': [0, 'always'],
  },
};
