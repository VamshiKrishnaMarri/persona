# Product Validation

Artifacts for validating the product before a **10-user private beta**. This
phase adds **no product features** — it designs the study, defines the metrics,
specifies instrumentation, and gates the beta.

| #    | Document                                                                 | Purpose                                                                            |
| ---- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| 0001 | [Usability Study & Success Metrics](./0001-usability-study.md)           | Moderated study of onboarding + wardrobe creation; the metrics that gate the beta. |
| 0002 | [Wardrobe-Journey Analytics Events](./0002-wardrobe-analytics-events.md) | The PII-free event catalog that makes the metrics measurable.                      |
| 0003 | [Vision Evaluation Dashboard](./0003-vision-evaluation-dashboard.md)     | Team dashboard for provider accuracy, calibration, cost, and latency.              |
| 0004 | [Beta Readiness Checklist](./0004-beta-readiness-checklist.md)           | The exit gate: what must be true before inviting 10 users.                         |
| 0005 | [Mobile Runtime Checklist](./0005-mobile-runtime-checklist.md)           | Simulator acceptance checks per screen (welcome→errors) before continuing.         |
| 0006 | [Brand Runtime Validation](./0006-brand-runtime-validation.md)           | Icon/splash/theme/nav verified on the iOS dev build; Android deferred.             |

**Headline recommendation:** launch the beta **manual-first** (Vision off) — the
production vision provider is pending the benchmark (ADR 0011); enable Vision as a
fast-follow once a provider is selected. See the checklist.
