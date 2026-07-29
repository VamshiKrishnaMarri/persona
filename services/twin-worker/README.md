# twin-worker — Human Core execution service

The self-hosted Python service that runs the Human Core reconstruction pipeline
off the request path (frozen architecture: [docs/0024](../../docs/0024-digital-twin-platform-blueprint.md), ADR-003). It consumes
`twin.generate` jobs from **BullMQ (Redis)**, runs the pipeline **stages**, produces
a **`CanonicalHuman`** (the source of truth — same shape as
`packages/types/src/human-core.ts`), stores it, and streams **stage progress**.

Today every stage is a **mock** (no GPU, no models) so the execution boundary —
`Mobile → NestJS → BullMQ → twin-worker → CanonicalHuman → storage → response` —
is provable end-to-end. Real OSS models replace the mocks **one at a time**
(BiRefNet → SCHP → RTMPose → Metric3D → Anny), each independently testable,
graceful, confidence-exposing, and replaceable.

## Boundary contract (must match the NestJS side)
- Queue: `twin-generate` (env `TWIN_QUEUE`)
- Job data: `{ twinId, userId, heightCm, weightKg?, imageRefs: [{view, storageKey}] }`
- Progress: `job.updateProgress({ stage, pct, message })` — matches `TwinProgress`
- Result: `{ canonicalHuman, storageKey }`

## Run
```bash
# Whole boundary (Redis + worker) from the repo root:
docker compose up --build

# Or locally:
pip install -r requirements.txt
REDIS_URL=redis://localhost:6379 python worker.py     # queue consumer
uvicorn app:app --port 8100                           # HTTP surface (/health, /body/estimate)

# Stage unit tests (no Redis needed):
python test_stages.py
```

## Stages
`validating → segmenting → human_parsing → pose_estimation → depth_estimation → body_reconstruction → rigging → exporting` (see `stages.py`).
