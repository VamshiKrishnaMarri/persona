# Colors

The approved Persona palette. **Source of truth:**
[`packages/ui/src/theme/tokens.ts`](../packages/ui/src/theme/tokens.ts) — this
document mirrors it for brand/design use. If they ever diverge, the tokens win;
update this file to match.

Aesthetic: premium, dark, fashion-forward — near-black grounds, ivory type, a
champagne-gold accent, and a soft iridescent gradient reserved for affirmative
CTAs.

## Grounds (near-black)

| Token       | Hex       | Use                                  |
| ----------- | --------- | ------------------------------------ |
| `black.900` | `#0B0B0D` | App ground / `surface`; brand ground |
| `black.800` | `#141416` | Elevated surface (`surfaceElevated`) |
| `black.700` | `#1B1B1F` | Raised panels                        |
| `black.600` | `#26262B` | `border`                             |
| `black.500` | `#3A3A40` | Hairlines / disabled                 |

## Ivory (type & light surfaces)

| Token       | Hex       | Use                               |
| ----------- | --------- | --------------------------------- |
| `ivory.100` | `#F5F3EE` | Primary text; ivory primary pills |
| `ivory.200` | `#E7E3DA` | Secondary light surface           |
| `ivory.300` | `#CFCABD` | Muted light                       |

## Champagne gold (accent)

| Token      | Hex       | Use                          |
| ---------- | --------- | ---------------------------- |
| `gold.700` | `#8C5E33` | Deep gold (gradient anchor)  |
| `gold.600` | `#A8763E` | Gradient mid                 |
| `gold.500` | `#C9A25E` | **Accent** (badges, sparkle) |
| `gold.400` | `#DEBE84` | Light gold                   |
| `gold.300` | `#E8CC8E` | Highlight (gradient top)     |

## Mauve (secondary accent)

| Token       | Hex       | Use                         |
| ----------- | --------- | --------------------------- |
| `mauve.500` | `#8B7A9B` | Iridescent/feedback accents |
| `mauve.400` | `#A98BB0` | Lighter mauve               |

## Text

| Token            | Hex       | Use                     |
| ---------------- | --------- | ----------------------- |
| `text.primary`   | `#F5F3EE` | Body / headings on dark |
| `text.secondary` | `#A7A39B` | Secondary copy          |
| `text.tertiary`  | `#6E6A62` | Captions / muted        |
| `text.onLight`   | `#0B0B0D` | Text on ivory (pills)   |

## Status colors

Functional only — muted, desaturated tones chosen to sit inside the luxury
palette (never neon/alert-bright). Defined in `colors.status` (tokens).

| Token            | Hex       | Use                    |
| ---------------- | --------- | ---------------------- |
| `status.success` | `#7FA98B` | Success / confirmation |
| `status.warning` | `#E0A94A` | Warning / caution      |
| `status.error`   | `#CC6F63` | Error / destructive    |

## Gradients

| Token                  | Stops                         | Direction / use                     |
| ---------------------- | ----------------------------- | ----------------------------------- |
| `gradients.gold`       | `#E8CC8E → #C9A25E → #A8763E` | Warm brand gradient (logo / glow)   |
| `gradients.iridescent` | `#C9B7E8 → #E9C4D6 → #EAD9C2` | Affirmative CTAs (left→right)       |
| `gradients.surface`    | `#1C1A18 → #141210 → #0E0D0C` | Image placeholders / hero backdrops |

**Brand-surface grounds:** app icon and splash use `#0B0B0D` as the background
(wired in `apps/mobile/app.config.js`).

> Open item (design 0001 §4): confirm these **sampled** hex values against the
> official brand source. If a canonical spec differs, update the tokens first,
> then this file.
