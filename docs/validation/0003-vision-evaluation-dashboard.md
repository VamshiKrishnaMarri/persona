# Validation 0003 — Vision Evaluation Dashboard

Status: **Spec + template** · Phase: Product Validation · Date: 2026-07-17
Scope: an internal (team-only) dashboard to evaluate the Vision pipeline —
provider accuracy, human-in-the-loop calibration, quality, cost, and latency —
so the production provider is chosen **by data** (ADR 0011) and the pipeline is
monitored during beta. Not a user-facing product feature.

> A rendered template lives as a shareable **Artifact** (self-contained HTML);
> the figures there are illustrative until wired to the sources below. Source in
> [`vision-evaluation-dashboard.html`](./vision-evaluation-dashboard.html).

---

## 1. Panels & data sources

| Panel                             | Question it answers                                                         | Source                                                                                                                                                                                                 |
| --------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Provider benchmark**            | Which candidate is most accurate per attribute, and at what cost/latency?   | [`VisionBenchmark`](../../apps/api/src/modules/persona-core/vision/benchmark/vision-benchmark.ts) over the [golden dataset](../../apps/api/src/modules/persona-core/vision/benchmark/golden/README.md) |
| **Human-in-the-loop calibration** | Of what the model suggests, how much is accepted vs. edited, per attribute? | `suggestion_field_action` + `wardrobe_item_verified` ([0002](./0002-wardrobe-analytics-events.md))                                                                                                     |
| **Confidence calibration**        | Does a higher suggested confidence actually predict acceptance?             | `suggestion_field_action.suggestedConfidence` bucketed vs. accept rate                                                                                                                                 |
| **Quality gate**                  | How often are images rejected before inference, and why?                    | `garment_analysis_rejected_quality.reasons`                                                                                                                                                            |
| **Cost & latency**                | Per-detection cost and P50/P95 latency, per provider.                       | `garment_analysis_suggested` (`latencyMs`) + provenance `usage`                                                                                                                                        |

## 2. Two data planes

- **Offline (benchmark):** run the harness against the golden set for each
  candidate provider → per-attribute accuracy + cost + latency. This is the
  **provider-selection** input (ADR 0011, Phase 1) and gates prompt-version
  changes.
- **Online (beta telemetry):** the analytics funnel measures **real** acceptance
  and correction rates — the honest ground truth that validates (or corrects)
  self-reported confidence and the offline benchmark.

The dashboard shows both side by side: benchmark accuracy next to observed
acceptance. Divergence is a signal (e.g., a provider that scores well offline but
gets heavily corrected in the wild).

## 3. Definitions

- **Per-attribute accuracy (offline):** `correct ÷ total` on the golden set,
  scalars exact-match, colours/seasons/occasions set-match (see the
  [scorer](../../apps/api/src/modules/persona-core/vision/benchmark/scorer.ts)).
- **Acceptance rate (online):** `accepted ÷ suggested` per attribute.
- **Correction rate:** `1 − acceptance rate`.
- **Confidence calibration:** for each confidence bucket (e.g. 0.5–0.6, …,
  0.9–1.0), the observed acceptance rate; well-calibrated ⇒ monotonic and close
  to the diagonal.

## 4. Access & privacy

- **Internal only** (team). No end-user PII: the dashboard aggregates counts and
  rates keyed by attribute/provider, never garment names, brands, or images.
- Offline benchmark images live outside the repo; only labels + scores are shown.

## 5. Status

The **offline** plane is buildable today (the harness + golden dataset exist).
The **online** plane activates once the [analytics events](./0002-wardrobe-analytics-events.md)
are wired and `POSTHOG_KEY` is set for the beta. The Artifact renders the intended
layout with illustrative data so the team aligns on the panels before wiring.
