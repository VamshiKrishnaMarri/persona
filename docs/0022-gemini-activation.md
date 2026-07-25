# 0022 — Gemini Activation, Billing & Quota

How to turn on the real Gemini vision provider (garment analysis + body-measurement
estimation) and the Google billing/quota it requires. Validated during activation on
2026-07-25.

## TL;DR

AI vision is **feature-flagged and off by default** (`AI_VISION_PROVIDER=stub`). The
manual-measurement flow is the production path. Turn Gemini on only in environments
whose key has **billing/quota provisioned** and after the accuracy matrix has run on
real labeled body photos.

## Environment configuration

In `apps/api/.env` (never commit real keys):

```
GEMINI_API_KEY=<google-ai-studio-key>     # required for AI_VISION_PROVIDER=gemini
AI_VISION_PROVIDER=gemini                 # 'stub' (default) | 'gemini'
GEMINI_MODEL=gemini-flash-latest          # default in code; override to pin a model
VISION_ENABLED=true                       # feature flag for the garment-analysis pipeline
```

- `GEMINI_MODEL` defaults to **`gemini-flash-latest`** (`packages/config/src/env.ts`).
  During activation the older `gemini-2.0-flash` returned `429 RESOURCE_EXHAUSTED` on
  every call while `gemini-flash-latest` had quota + vision. Pin a specific model here
  only when we intentionally migrate.
- The DI factory (`apps/api/src/infra/ai/ai.module.ts`) throws on boot if
  `AI_VISION_PROVIDER=gemini` without a `GEMINI_API_KEY`, so a clean start confirms the
  key is loaded.

## Google billing / quota (the part that bites)

The API key authenticates independently of quota. A **`429 RESOURCE_EXHAUSTED`
("check your plan and billing details")** means the key's Google project has no
available quota — not an app bug, not a transient rate limit.

To provision for real usage:

1. Create the key in **Google AI Studio** (aistudio.google.com) under a project you
   control.
2. **Enable billing** on that project (Google Cloud Console → Billing → link the
   project), or ensure the free-tier daily/RPM quota for the chosen model is sufficient.
   Free-tier quota is **per model** — a 429 on one model does not mean the key is dead;
   another model may still have quota (that's why the default is `gemini-flash-latest`).
3. Check limits: <https://ai.google.dev/gemini-api/docs/rate-limits>. Monitor usage in
   AI Studio / Cloud Console.
4. Prefer a **billing-enabled** project for anything beyond a quick demo, so requests
   aren't capped by free-tier daily limits.

## Activation runbook

1. Set the three env vars above; restart the API (`pnpm --filter @persona/api dev`).
   A clean boot ⇒ key loaded + provider accepted.
2. Smoke-test connectivity with a real photo via the garment-analysis path
   (`POST /api/v1/analysis/garment`). A ~5–10s latency and `provenance.provider:"gemini"`
   confirm a real call (the stub returns in ~10ms).
3. Verify uncertainty handling: analysing a non-person image must return **no fabricated
   measurements** (empty set + "no person" note) — validated on 2026-07-25.

## Validation status (2026-07-25)

- ✅ Connectivity, auth, JSON round-trip, adapter hardening (429/blocked/empty surfaced
  cleanly, no crash, no fabrication).
- ✅ Estimator uncertainty handling: refused to invent measurements from a non-body
  image, 3/3 consistent. Latency ~5–7.5s; ~1,400 in / ~50 out tokens (≈ negligible cost
  at flash pricing).
- ❌ **Accuracy / confidence calibration: UNVALIDATED** — requires real labeled body
  photographs (front + side, known measurements). Not available in the build env.
- 🐞 Fixed: garment-attribute normalizer crashed on real-model `null` fields
  (`subcategory: null` → `null.trim()`); now null == "not provided" everywhere.

**Recommendation:** keep AI estimation **behind the beta/feature flag** until the
accuracy matrix is executed on labeled photos. Manual measurement remains the primary,
production experience; the demo runs on `stub` and needs no key.
