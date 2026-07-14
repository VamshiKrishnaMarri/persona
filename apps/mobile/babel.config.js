// Expo + NativeWind babel pipeline. `jsxImportSource: 'nativewind'` enables the
// `className` prop on React Native components (see docs/0005-mobile.md).
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
  };
};
