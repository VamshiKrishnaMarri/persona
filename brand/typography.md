# Typography

**Source of truth:**
[`packages/ui/src/theme/tokens.ts`](../packages/ui/src/theme/tokens.ts)
(`typography`). This mirrors it for brand/design use.

## Faces

| Role                 | Face                                     | Status                                      |
| -------------------- | ---------------------------------------- | ------------------------------------------- |
| **Approved**         | **Satoshi** (Light/Regular/Medium/Bold)  | Target; **not yet bundled** — files pending |
| **Interim (in use)** | **Inter** via `@expo-google-fonts/inter` | Active; scale & tracking already match      |

Satoshi replaces Inter once the licensed font files are delivered (see
[`logo/README.md`](./logo/README.md) siblings and the audit). The interim swap is
a single change to the token `family` map + `expo-font` load list.

### Weight → loaded family (interim)

| Weight     | Token family        | CSS weight |
| ---------- | ------------------- | ---------- |
| `light`    | `Inter_300Light`    | 300        |
| `regular`  | `Inter_400Regular`  | 400        |
| `medium`   | `Inter_500Medium`   | 500        |
| `semibold` | `Inter_600SemiBold` | 600        |

> React Native selects a face by **family name**, not `fontWeight` — the `family`
> map is authoritative.

## Scale

| Token     | Size (px) | Use              |
| --------- | --------- | ---------------- |
| `caption` | 13        | Captions / meta  |
| `body`    | 16        | Body / labels    |
| `title`   | 22        | Section titles   |
| `display` | 34        | Display headings |

## Tracking (letter-spacing)

| Token      | Value | Use                                      |
| ---------- | ----- | ---------------------------------------- |
| `wordmark` | 8     | The **PERSONA** product-surface wordmark |
| `label`    | 1.5   | Uppercase labels / eyebrows              |

## Text styles

The named styles for the app + brand. Sizes map to the token `size` scale where
one exists; `H1–H3`, `Button`, and `Label` extend it (proposed — confirm before
locking into tokens). All use the interim Inter family until Satoshi lands.

| Style   | Size | Weight   | Tracking | Token size   | Use                        |
| ------- | ---- | -------- | -------- | ------------ | -------------------------- |
| Display | 34   | light    | 0        | `display`    | Hero / display headings    |
| H1      | 28   | semibold | 0        | _(proposed)_ | Screen titles              |
| H2      | 24   | semibold | 0        | _(proposed)_ | Section headings           |
| H3      | 20   | medium   | 0        | _(proposed)_ | Sub-headings               |
| Title   | 22   | semibold | 0        | `title`      | Card / group titles        |
| Body    | 16   | regular  | 0        | `body`       | Body copy, labels          |
| Caption | 13   | regular  | 0        | `caption`    | Captions, meta             |
| Button  | 16   | semibold | 0        | `body`       | Button labels              |
| Label   | 12   | medium   | 1.5      | _(proposed)_ | Uppercase eyebrows / chips |

## Wordmark

- **Product surfaces (Welcome + in-app):** `PERSONA` — uppercase, letter-spaced
  (`tracking.wordmark = 8`), set in the interim face. This is the approved mockup
  treatment (canonical — see [`usage.md`](./usage.md)).
- **Brand surfaces (logo lockups):** `persona` — lowercase logotype, delivered as
  vector in [`logo/persona-wordmark.svg`](./logo).
