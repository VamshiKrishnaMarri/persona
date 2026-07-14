// Monorepo-aware Metro config.
//
// Two things matter in a pnpm workspace:
//   1. Metro must watch the repo root so it can resolve workspace packages
//      (@persona/ui, @persona/shared, …) from source.
//   2. It must look in both the app's and the root's node_modules.
// NativeWind is layered on top to compile Tailwind classes.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];
config.resolver.disableHierarchicalLookup = false;

module.exports = withNativeWind(config, { input: './global.css' });
