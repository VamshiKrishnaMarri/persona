# Icons — required production files

App-icon PNGs, exported from `logo/persona-mark.svg` on the brand ground. These
are consumed automatically by [`apps/mobile/app.config.js`](../../apps/mobile/app.config.js)
once present.

**Delivered (v1, 2026-07-20):** `app-icon-1024.png` (1024², opaque),
`adaptive-icon.png` (1024², transparent), `favicon.png` (48²), plus editable
masters `app-icon.svg` and `adaptive-foreground.svg`. Verified via `expo prebuild`.

## Required files

| File                | Format | Dimensions  | Spec                                                                                         | Wires to (`app.config.js`)                                 |
| ------------------- | ------ | ----------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `app-icon-1024.png` | PNG    | 1024 × 1024 | **Opaque** (no alpha), no rounded corners (OS masks). Mark on brand ground `#0B0B0D`         | `expo.icon`                                                |
| `adaptive-icon.png` | PNG    | 1024 × 1024 | **Transparent** foreground; keep the mark within the centered ~66% safe zone (Android masks) | `expo.android.adaptiveIcon.foregroundImage` (bg `#0B0B0D`) |
| `favicon.png`       | PNG    | 48 × 48     | Transparent or on ground; simplified mark that reads at 16 px                                | `expo.web.favicon`                                         |

**Notes:** the store icon must be fully opaque (Apple rejects alpha). Android's
adaptive foreground is masked to a circle/squircle — keep critical marks inside
the safe zone. Background color is applied by config (`#0B0B0D`), so the adaptive
foreground should be transparent.
