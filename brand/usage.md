# Usage — canonical brand decisions & app consumption

## Canonical decisions (2026-07-20)

1. **Tagline:** **WEAR YOUR CONFIDENCE** is canonical. (The reference board
   variant "Become your best self" is superseded.)
2. **Brand surfaces** — app icon, splash, marketing: use the **gold face/profile
   mark with the wordmark**.
3. **Product surfaces** — Welcome and in-app screens: follow the approved mockups.
   **Keep the ✦ sparkle + PERSONA wordmark** unless a later design revision
   replaces it. The sparkle is the approved treatment here, **not a placeholder**.
4. **Production assets only.** The JPEG boards are design references. Assets are
   never cropped, upscaled, traced, or recreated from them.

## How the app consumes brand assets

[`apps/mobile/app.config.js`](../apps/mobile/app.config.js) is a dynamic Expo
config that extends `app.json`. It wires each branding asset **only when the file
exists** under this `brand/` kit:

| Brand file                | `app.config.js` target                               | Ground    |
| ------------------------- | ---------------------------------------------------- | --------- |
| `icons/app-icon-1024.png` | `expo.icon`                                          | opaque    |
| `splash/splash-logo.png`  | `expo.splash.image` (`resizeMode: contain`)          | `#0B0B0D` |
| `icons/adaptive-icon.png` | `expo.android.adaptiveIcon.foregroundImage`          | `#0B0B0D` |
| `icons/favicon.png`       | `expo.web.favicon`                                   | —         |
| `logo/*.svg`              | **none** (brand source of truth; not bundled in-app) | —         |

While the files are absent the config is a **no-op** — the app keeps Expo
defaults (current behavior), and no build references a missing file. Dropping the
real exports in is enough; **no code change** is needed to consume them.

### Integration checkpoint

The consumed PNGs are referenced from the repo-root `brand/` kit, which sits
outside the `apps/mobile` project. If `expo prebuild` rejects an out-of-root
asset once the real files land, copy the four consumed PNGs into
`apps/mobile/assets/` and point `BRAND_DIR` in `app.config.js` there — no other
change. This is verified at integration time (assets are absent today).

## Related

- Palette: [`colors.md`](./colors.md) · Type: [`typography.md`](./typography.md)
- Required files: [`logo/`](./logo), [`icons/`](./icons), [`splash/`](./splash)
- Live compliance: [`../docs/design/0008-design-asset-audit.md`](../docs/design/0008-design-asset-audit.md)
