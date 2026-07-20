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

**Master vector kit v1 delivered (2026-07-20).** The logo/icon/splash vectors and
PNG exports are present and wired into the app via
[`apps/mobile/app.config.js`](../apps/mobile/app.config.js) (verified with
`expo prebuild` — the native iOS icon + splash generate cleanly). This is an
original production build of the approved concept, authored from one shared
geometry; review and request refinements. See
[`../docs/design/0008-design-asset-audit.md`](../docs/design/0008-design-asset-audit.md)
for the compliance status and [`export.md`](./export.md) for the master→export map.

Follow-ups: wordmark is editable live text (set in Satoshi + outline for final);
PDF export needs a vector app.

The single source of truth for **tokens** (colors, type, spacing, motion) remains
[`packages/ui/src/theme/tokens.ts`](../packages/ui/src/theme/tokens.ts);
`colors.md` and `typography.md` here mirror it for brand/design use.
