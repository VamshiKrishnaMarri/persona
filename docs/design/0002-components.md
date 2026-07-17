# Design 0002 — UI Components

Status: **Living** · Date: 2026-07-17
The shared primitives seen in the mockups' design-system panel (buttons, cards,
chips, list rows, progress, type). They live in `apps/mobile/src/components/ui`
and consume `@persona/ui` tokens (single source of truth). No component is
invented — each maps to something in the approved design.

---

## Foundations

- **Type — `AppText`.** Every string renders through it. `weight` maps to the
  loaded Inter family (RN selects a face by family name, not `fontWeight`), `tone`
  maps to a text tier (`primary`/`secondary`/`tertiary`/`onLight`/`accent`),
  `size`/`tracking` are explicit. Scale: caption 13 · body 16 · title 22 ·
  display 34.
- **Colour + radius + spacing** come from tokens: near-black grounds
  (`#0B0B0D`/`#141416`), ivory type, champagne-gold accent, 8-pt spacing, 20px
  cards, full-round pills.

## Controls

| Component          | Role (mockup)                                 | Spec                                                                                         |
| ------------------ | --------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `Button` (primary) | Ivory pill — "Get Started", "Next"            | full-round, ivory bg, `onLight` label, 17px vertical padding; `pressed` 0.85, `disabled` 0.4 |
| `Button` (ghost)   | Quiet secondary                               | transparent, 1px border, primary label                                                       |
| `GradientButton`   | Affirmative CTA — "Looks Good", "I Wore This" | iridescent gradient (`#C9B7E8→#E9C4D6→#EAD9C2`), horizontal, `onLight` label                 |
| `OptionRow`        | Multi-select goal row (1/5)                   | icon + label + trailing check; selected → gold border, faint gold fill, filled gold check    |
| `ProgressBar`      | Step progress (1/5)                           | 3px track (`black.600`), ivory fill = `step/total`; `progressbar` a11y role                  |
| `OnboardingHeader` | Back + "n/total"                              | 44px row, `ChevronLeft`, right-aligned counter                                               |
| `ImagePlaceholder` | Curated stand-in for photography              | warm dark gradient panel (not a grey box) + hairline + optional uppercase label              |

## Interaction & accessibility

- Pressables expose `accessibilityRole` (`button`/`checkbox`) and state
  (`checked`, `progressbar` value); back/like carry `accessibilityLabel`.
- Touch feedback is a uniform `pressed` opacity; motion is minimal by design.
- Icons: Lucide (interim), thin `strokeWidth` 1.25–1.5 to match the mockups'
  line weight.

## Pending / raised

- **Chip / segmented control** (collection filters "All · Tops · …") builds with
  the wardrobe collection screen.
- Satoshi replaces Inter (family swap only) when the font ships.
- The gradient/pill treatments are final; the **iridescent stops** are pending
  confirmation against the design source (Design Review 0001 §4).
