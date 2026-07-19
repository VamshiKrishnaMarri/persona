# Persona Brand Kit

The **source of truth** for Persona's brand assets and their usage. Design drops
production exports here; engineering consumes them from here.

**Production assets only.** The JPEG presentation boards (`persona1–3.jpeg`) are
**design references**, not production assets. Assets are never traced, cropped,
upscaled, or recreated from them — only true exported source files (SVG / PNG)
are used.

## Structure

| Path                               | Holds                                                        |
| ---------------------------------- | ------------------------------------------------------------ |
| [`logo/`](./logo)                  | Vector logo files (mark, wordmark, lockups) — see its README |
| [`icons/`](./icons)                | App-icon PNGs (store icon, Android adaptive, web favicon)    |
| [`splash/`](./splash)              | Launch-splash PNG                                            |
| [`colors.md`](./colors.md)         | Approved palette + gradients (mirrors the UI tokens)         |
| [`typography.md`](./typography.md) | Type system (Satoshi target, Inter interim)                  |
| [`usage.md`](./usage.md)           | Canonical brand decisions + how the app consumes assets      |

## Status

The asset folders currently contain **specs only** — the production files listed
in each folder's README are **not yet delivered**. Until they are, the app uses
Expo defaults (no custom icon/splash); nothing in the UI is affected. See
[`../docs/design/0008-design-asset-audit.md`](../docs/design/0008-design-asset-audit.md)
for the live compliance status.

The single source of truth for **tokens** (colors, type, spacing, motion) remains
[`packages/ui/src/theme/tokens.ts`](../packages/ui/src/theme/tokens.ts);
`colors.md` and `typography.md` here mirror it for brand/design use.
