// API test runner. Runs both unit specs (src/**/*.spec.ts) and Supertest
// integration specs (test/**/*.e2e-spec.ts). The integration layer overrides all
// I/O ports with in-memory fakes, so it needs no live database/Redis/R2
// (docs/0012-development.md).
/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  roots: ['<rootDir>/src', '<rootDir>/test'],
  testRegex: '.*\\.(spec|e2e-spec)\\.ts$',
  moduleFileExtensions: ['ts', 'js', 'json'],
  clearMocks: true,
};
