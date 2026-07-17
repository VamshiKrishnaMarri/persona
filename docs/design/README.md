# Design

Implementation documentation for the approved Persona design language — the
mockups are the **visual source of truth**; these docs record how each screen and
component is built (behaviour, spacing, components, interactions) alongside the
engineering docs. Every screen is approved in the design source before coding;
missing assets or decisions are raised as Design Reviews, not improvised.

| #    | Document                                                               | Purpose                                                                                 |
| ---- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 0001 | [Mobile Design Implementation](./0001-mobile-design-implementation.md) | The approved language, extracted tokens, confirmed deviations, asset gaps, screen plan. |
| 0002 | [UI Components](./0002-components.md)                                  | The shared primitives (buttons, cards, chips, rows, progress, type).                    |
| 0003 | [Onboarding](./0003-onboarding.md)                                     | The welcome + 5-step flow: layout, spacing, interactions, deferred work.                |

**Interim asset decisions (approved 2026-07-17):** Inter stands in for Satoshi ·
Lucide is the interim icon set · curated Persona-style placeholders replace stock
photography · `expo-linear-gradient` is an approved dependency · the official logo
arrives as SVG source (never traced from raster).

**Build order:** onboarding → bottom-nav shell → Home → wardrobe collection →
upload flow → AI analysis → review & verify.
