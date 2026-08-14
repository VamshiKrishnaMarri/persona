# Scoring rubric & thresholds

Two reviewers score every output **blind** (don't reveal which model made it). Average
the two. Fill one row per output in `scoring_sheet.csv`.

## Per-output fields

| Field | Scale | Meaning |
|---|---|---|
| `garment_fidelity` | 1–5 | texture, color, pattern, **logo** faithfully preserved |
| `identity` | 1–5 | face, skin tone, body shape, **background** left untouched |
| `fit_realism` | 1–5 | drape, length, arm/waist occlusion; no melting/warping |
| `artifacts` | `none` / `minor` / `severe` | mangled hands, extra limbs, garment bleeding onto skin |
| `would_show` | `yes` / `no` | reviewer gut: would you show this to a real Persona user? |
| `latency_s` | number | from `run_log.csv` |
| `failure_tags` | free text, `;`-sep | e.g. `logo_garbled;arm_occlusion;wrong_length` |

Standard failure tags: `texture_loss` `color_shift` `logo_garbled` `unrealistic_drape`
`arm_occlusion` `hand_artifacts` `background_changed` `identity_changed` `garment_bleed`
`wrong_length` `mask_leakage`.

## Pass thresholds ("good enough")

| Metric | Bar |
|---|---|
| `garment_fidelity` ≥ 4 | on ≥ **70%** of cells |
| `identity` ≥ 4 | on ≥ **80%** of cells |
| `fit_realism` average | ≥ **3.5** |
| `artifacts` = severe | on < **20%** |
| **`would_show` = yes** (headline) | ≥ **60%** |

## Verdict (computed by `aggregate_scores.py`)

- **GO** — overall meets all bars → try-on is a feature. Launch generator: fal.ai (~$0.04/img) or registered/commercial license.
- **CONDITIONAL** — **tops** (top + outerwear + dress) meet the bars but **bottoms/full-body** don't → ship **tops-first**, defer bottoms.
- **NO-GO** — identity or garment fidelity fails broadly → sanity-check ~10 cells on a paid fal.ai model; if that's also weak, **lead with sizing** instead (the teardown fallback).

## Fairness (non-negotiable)

The aggregator also reports `would_show` **per skin tone**. If any group is far below the
best (< 0.5×), that's a **launch blocker** regardless of the overall verdict — surface it,
don't average it away.
