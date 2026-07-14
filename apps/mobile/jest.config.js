/**
 * Mobile test runner. `jest-expo` provides the Expo/React Native transform and
 * environment; its major tracks the Expo SDK (52). Component-rendering tests
 * (@testing-library/react-native) arrive with the first UI-behaviour tests.
 *
 * @type {import('jest').Config}
 */
module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/*.spec.{ts,tsx}'],
};
