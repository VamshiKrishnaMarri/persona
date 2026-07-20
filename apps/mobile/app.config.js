// Dynamic Expo config. Extends app.json and wires PRODUCTION branding assets
// (app icon, splash, adaptive icon, favicon) ONLY when the exported files exist
// under the repo-root `brand/` kit.
//
// While those assets are absent, this returns app.json unchanged — so the app
// keeps Expo's defaults (the current, intentional placeholder behavior) and the
// build never references a missing file. When design drops the real exports into
// `brand/` (see brand/usage.md), they are consumed automatically with no code
// change and no UI/navigation change.
//
// Brand vs product surfaces (canonical, 2026-07-20): the gold face/profile mark
// is a BRAND surface asset (icon/splash/marketing) and is wired here. PRODUCT
// surfaces (Welcome + in-app) keep the ✦ sparkle + PERSONA wordmark per the
// approved mockups and are NOT touched by this file.

const fs = require('fs');
const path = require('path');

// Source of truth = the repo-root brand kit. NOTE (integration checkpoint):
// these paths are outside the app project. If `expo prebuild` rejects an
// out-of-root asset once the real files land, copy the four consumed PNGs into
// `apps/mobile/assets/` and point BRAND_DIR there — nothing else changes.
const BRAND_DIR = path.resolve(__dirname, '../../brand');
const GROUND = '#0B0B0D'; // colors.black[900] — brand ground

const ASSETS = {
  icon: 'icons/app-icon-1024.png',
  adaptiveIcon: 'icons/adaptive-icon.png',
  favicon: 'icons/favicon.png',
  splash: 'splash/splash-logo.png',
};

const assetPath = (rel) => path.join(BRAND_DIR, rel);
const present = (rel) => fs.existsSync(assetPath(rel));

module.exports = ({ config }) => {
  if (present(ASSETS.icon)) {
    config.icon = assetPath(ASSETS.icon);
  }

  if (present(ASSETS.splash)) {
    config.splash = {
      image: assetPath(ASSETS.splash),
      // The mark PNG carries its own dark ground; `cover` fills the screen with
      // it so there's no letterbox band against the splash background.
      resizeMode: 'cover',
      backgroundColor: GROUND,
    };
  }

  if (present(ASSETS.adaptiveIcon)) {
    config.android = {
      ...(config.android || {}),
      adaptiveIcon: {
        foregroundImage: assetPath(ASSETS.adaptiveIcon),
        backgroundColor: GROUND,
      },
    };
  }

  if (present(ASSETS.favicon)) {
    config.web = { ...(config.web || {}), favicon: assetPath(ASSETS.favicon) };
  }

  return config;
};
