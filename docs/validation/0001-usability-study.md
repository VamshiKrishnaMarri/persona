# Validation 0001 — Onboarding & Wardrobe-Creation Usability Study

Status: **Plan — ready to run** · Phase: Product Validation · Date: 2026-07-17
Scope: a moderated usability study of the two flows that decide activation —
**onboarding** and **wardrobe creation** (manual + AI-assisted) — plus the
success metrics that gate the private beta. No product features are built here.

> Gender-inclusive by construction (see [0002-product](../0002-product.md),
> [0021](../0021-persona-domain-model.md)): garments are described by attributes,
> never gender. Recruit and analyse accordingly.

---

## 1. Objectives

1. Can a person **onboard** (identity + preferences + consents) without confusion,
   quickly, and understand why each step is asked?
2. Can they **build a wardrobe** efficiently — both by **manual** entry and by
   **photo + AI** — and do they **trust and verify** AI suggestions rather than
   accept blindly?
3. Where is the **friction** (drop-off, hesitation, errors, mistrust)?
4. Does AI assistance **save time** versus manual entry, and are its suggestions
   **accurate enough** to be worth reviewing?

## 2. Participants

- **8–12 moderated sessions** (saturation usually by ~8). May overlap the
  10-user beta cohort or be recruited separately.
- **Diversity quotas:** gender identity (incl. non-binary), age, tech comfort,
  wardrobe size, and style range. Screen out fashion-industry professionals
  (not representative).
- **Screener:** owns a smartphone; willing to photograph ≥ 5 garments; consents
  to session recording and data handling.

## 3. Method

- **Moderated, task-based, think-aloud.** 45–60 min, remote or in person.
- Recorded **with explicit consent**; recordings deleted after analysis
  (aligns with [RFC 0001](../rfc/0001-data-retention-and-erasure.md)).
- One **pilot** session first to de-risk the script, then 8–12.

### Tasks

| #   | Task                                                               | Primarily tests             |
| --- | ------------------------------------------------------------------ | --------------------------- |
| 1   | Sign up and complete onboarding.                                   | Onboarding completion       |
| 2   | Add **3 garments manually**.                                       | Manual time/garment, errors |
| 3   | Add **3 garments by photo**; review and **verify** AI suggestions. | AI time, correction, trust  |
| 4   | Find a specific item (filter by category / favourite).             | Findability                 |
| 5   | Archive one item and favourite another.                            | Lifecycle clarity           |

- After each task: **SEQ** (Single Ease Question, 1–7).
- At the end: **SUS** (System Usability Scale) + 5 open questions (trust in AI,
  clarity of consents, what felt slow, what was delightful, would-you-continue).

## 4. What we capture

- **Behavioural:** task completion, time-on-task, error count, number of AI
  suggestion **corrections**, drop-off points. Triangulated with the product
  analytics funnel ([0002 — wardrobe analytics events](./0002-wardrobe-analytics-events.md)).
- **Attitudinal:** SEQ, SUS, and coded qualitative themes (trust, effort, value).

## 5. Ethics, consent & data handling

- **Informed consent** for participation and recording; right to withdraw at any
  time with data deletion.
- Study data is **PII-minimised**; recordings are access-controlled and deleted
  post-analysis.
- The app's own **consent scopes** (`photos`, `camera`, `analytics`) are exercised
  as part of Task 1; note any confusion — consent clarity is itself a finding.
- Photos are personal data: captured only with consent, erasable with the account
  (RFC 0001).

## 6. Analysis plan

- Per-task **completion rate** and **median time**; manual vs. AI-assisted time
  compared directly (Task 2 vs. Task 3).
- **Thematic analysis** of think-aloud + open questions (trust, effort, value).
- **Triangulate** qualitative friction with the analytics funnel drop-off.
- Output: a findings report ranked by severity, feeding the
  [Beta Readiness Checklist](./0004-beta-readiness-checklist.md).

---

## 7. Success metrics (beta go/no-go)

Definitions are precise so they map 1:1 onto analytics events
([0002](./0002-wardrobe-analytics-events.md)). Targets are **initial hypotheses**
to validate, not hard SLAs.

| Metric                             | Definition                                                                 | Source                                                           | Target                              |
| ---------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------- |
| **Onboarding completion rate**     | `onboarding_completed` ÷ `onboarding_started`                              | analytics                                                        | **≥ 80%**                           |
| **Wardrobe activation rate**       | users who create **≥ 5 items** ÷ beta users                                | analytics                                                        | **≥ 70%**                           |
| **Time per garment (manual)**      | median secs, `item_create_started`→`wardrobe_item_created` (source=manual) | analytics + study                                                | baseline                            |
| **Time per garment (AI-assisted)** | median secs, `item_create_started`→`wardrobe_item_verified` (source=photo) | analytics + study                                                | **< manual**, and **< 45 s**        |
| **Correction rate (AI)**           | edited fields ÷ suggested fields, overall + per attribute                  | verify flow                                                      | **≤ 30%** overall                   |
| **AI accuracy (per attribute)**    | accepted-without-edit ÷ suggested, per attribute                           | verify flow + [benchmark](./0003-vision-evaluation-dashboard.md) | **≥ 85%** category & primary colour |
| **Abandonment rate**               | `item_create_abandoned` ÷ `item_create_started`                            | analytics                                                        | **< 20%**                           |
| **Suggestion acceptance rate**     | suggestions accepted as-is ÷ suggested                                     | verify flow                                                      | **≥ 70%**                           |
| **Quality-gate rejection rate**    | `garment_analysis_rejected_quality` ÷ `garment_analysis_requested`         | analytics                                                        | **< 15%** (else UX/guidance issue)  |
| **Analysis latency (P95)**         | `garment_analysis_suggested.latencyMs` P95                                 | analytics                                                        | **< 8 s** (per ADR 0011)            |
| **SUS**                            | System Usability Scale                                                     | study                                                            | **≥ 68** (above average)            |

**Go/no-go:** onboarding ≥ 80%, activation ≥ 70%, AI correction ≤ 30%, and no
severity-1 usability defect open. Vision metrics apply only if Vision is enabled
for the beta (see the readiness checklist — the production provider is pending the
benchmark, ADR 0011).
