# Splash — required production file

The launch splash, shown on a solid brand ground while the app boots. Consumed by
[`apps/mobile/app.config.js`](../../apps/mobile/app.config.js) once present.

**Delivered (v1, 2026-07-20):** `splash-logo.png` (1024², transparent) + editable
master `splash-logo.svg`. Rendered `contain` on `#0B0B0D`. Verified via
`expo prebuild` (native splash assets generate cleanly).

## Required file

| File              | Format | Dimensions            | Spec                                                                  | Wires to (`app.config.js`)                                |
| ----------------- | ------ | --------------------- | --------------------------------------------------------------------- | --------------------------------------------------------- |
| `splash-logo.png` | PNG    | ~1200–2048 px, square | **Transparent** background; the mark (optionally + wordmark) centered | `expo.splash.image` (`resizeMode: contain`, bg `#0B0B0D`) |

**Notes:** the config renders it `contain` on `#0B0B0D`, so export the artwork on
a **transparent** canvas — do not bake in the background. Center the mark with
generous padding; it is scaled to fit, not full-bleed. The brand-surface splash
uses the gold face/profile mark + wordmark (canonical decision — see
[`../usage.md`](../usage.md)).
