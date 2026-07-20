# Export presets

How the master vectors map to production exports. The **SVGs are the editable
masters**; PNGs are generated from them.

## Masters (editable vector)

| Master                                          | Notes                                  |
| ----------------------------------------------- | -------------------------------------- |
| `logo/persona-mark.svg`                         | Primary mark, gold gradient            |
| `logo/persona-mark-{gold,white,black,mono}.svg` | Solid color variants                   |
| `logo/persona-wordmark.svg`                     | Wordmark (editable text — see below)   |
| `logo/logo-horizontal.svg`                      | Mark + wordmark + tagline (horizontal) |
| `logo/logo-stacked.svg`                         | Mark + wordmark + tagline (vertical)   |
| `icons/app-icon.svg`                            | App-icon master (mark on `#0B0B0D`)    |
| `icons/adaptive-foreground.svg`                 | Adaptive foreground master (safe zone) |
| `splash/splash-logo.svg`                        | Splash logo master (= mark)            |

## Production exports (consumed by the app)

| Export                    | From                            | Spec      | Alpha |
| ------------------------- | ------------------------------- | --------- | ----- |
| `icons/app-icon-1024.png` | `icons/app-icon.svg`            | 1024×1024 | no    |
| `icons/adaptive-icon.png` | `icons/adaptive-foreground.svg` | 1024×1024 | yes   |
| `icons/favicon.png`       | `icons/app-icon.svg`            | 48×48     | no    |
| `splash/splash-logo.png`  | `splash/splash-logo.svg`        | 1024×1024 | yes   |

These are wired by [`apps/mobile/app.config.js`](../apps/mobile/app.config.js)
(icon / splash / adaptive / favicon). Verified via `expo prebuild` — the native
iOS `AppIcon` + splash assets generate from these with no errors.

## Regenerating

The vectors are hand-authored from one shared geometry (hook + bowl + profile).
To re-export PNGs at other sizes, rasterize the SVG masters (any SVG→PNG tool:
`rsvg-convert`, `resvg`, Inkscape, or headless Chrome `--screenshot`).

## Not produced here

- **PDF** — requires a vector app (Illustrator/Figma "Export as PDF"); the SVG is
  the portable master and imports directly.
- **Wordmark outlines** — `persona-wordmark.svg` is **editable live text**
  (`font-family: Satoshi, Inter, …`). For final production, set it in **Satoshi**
  and **outline to paths** so it is font-independent. Until Satoshi is licensed,
  it renders in the Inter/system fallback.
