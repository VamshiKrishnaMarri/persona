"""
Human Core twin-worker — consumes `twin.generate` jobs from BullMQ (Redis),
runs the Twin Pipeline, produces a CanonicalHuman, stores it, and reports stage
progress. This is the self-hosted GPU service in the frozen architecture
(docs/0024 ADR-003). It runs the real OSS-model pipeline
(`build_model_pipeline`); each model slot degrades to its mock when the model's
deps/weights/GPU are unavailable, so the worker runs everywhere (set
`TWIN_FORCE_MOCK=1` to force mocks) and the execution boundary stays provable.

Boundary contract (must match the NestJS side):
  Queue name:  "twin-generate"
  Job data:    { twinId, userId, heightCm, weightKg?, imageRefs: [{view, storageKey}] }
  Progress:    job.updateProgress({ stage, pct, message })   # matches TwinProgress
  Result:      { canonicalHuman, storageKey, metrics }        # metrics is additive/optional
"""
from __future__ import annotations

import asyncio
import json
import os
from typing import Any

from bullmq import Worker  # bullmq (python) — Apache-2.0

from pipeline import (
    CancellationToken,
    StageError,
    StageEvent,
    TwinPipelineContext,
)
from pipeline.models import build_model_pipeline

REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379")
QUEUE_NAME = os.environ.get("TWIN_QUEUE", "twin-generate")
# Operational override: force every model slot to its mock (e.g. staging/CI).
FORCE_MOCK = os.environ.get("TWIN_FORCE_MOCK", "").lower() in ("1", "true", "yes")


def make_pipeline():
    """The real model pipeline; each slot degrades to its mock when the model is
    unavailable (no GPU/weights), so this is safe to use in every environment."""
    return build_model_pipeline(force_fallback=True) if FORCE_MOCK else build_model_pipeline()

STAGE_LABELS = {
    "validating": "Checking your photos",
    "segmenting": "Isolating you from the background",
    "human_parsing": "Understanding body parts",
    "pose_estimation": "Reading your pose",
    "depth_estimation": "Estimating depth",
    "body_reconstruction": "Building your body",
    "rigging": "Adding a skeleton",
    "exporting": "Finishing your model",
}


def store_canonical_human(twin_id: str, user_id: str, human: dict[str, Any]) -> str:
    """Persist the CanonicalHuman (storage-by-key). Real impl writes to R2 via boto3;
    the skeleton writes to a local ./_artifacts dir so the boundary is demonstrable."""
    out_dir = os.environ.get("ARTIFACT_DIR", "./_artifacts")
    key = f"twins/{user_id}/{twin_id}/canonical-human.json"
    path = os.path.join(out_dir, key)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(human, f, indent=2)
    return key


async def process(job: Any, _token: str) -> dict[str, Any]:
    data = job.data if isinstance(job.data, dict) else json.loads(job.data)
    twin_id = data.get("twinId", "unknown")
    user_id = data.get("userId", "unknown")
    print(f"[twin-worker] job {job.id} twin={twin_id} start")

    loop = asyncio.get_event_loop()

    async def report(stage: str, pct: int) -> None:
        await job.updateProgress({"stage": stage, "pct": pct, "message": STAGE_LABELS.get(stage, stage)})

    def on_event(event: StageEvent) -> None:
        # Bridge the pipeline's sync progress event → async job progress.
        loop.create_task(report(event.stage, event.pct))

    pipeline = make_pipeline()
    ctx = TwinPipelineContext(job=data, cancel_token=CancellationToken())
    ctx.emit = on_event
    # Mock stages are fast + non-blocking; a real (model) pipeline offloads
    # `pipeline.run` to a thread executor so the event loop keeps serving.
    result = pipeline.run(ctx)

    if result.status != "ready" or result.human is None:
        print(f"[twin-worker] job {job.id} {result.status} at {result.failed_stage}: {result.error}")
        raise StageError(result.error or f"pipeline {result.status}")

    key = store_canonical_human(twin_id, user_id, result.human)
    await report("exporting", 100)
    print(
        f"[twin-worker] job {job.id} ready → {key} "
        f"(confidence={result.metrics.overall_confidence}, {result.metrics.total_ms:.0f}ms)"
    )
    return {
        "canonicalHuman": result.human,
        "storageKey": key,
        "metrics": result.metrics.as_dict(),
    }


def main() -> None:
    print(f"[twin-worker] consuming '{QUEUE_NAME}' from {REDIS_URL}")
    worker = Worker(QUEUE_NAME, process, {"connection": REDIS_URL})

    async def _run() -> None:
        try:
            while True:
                await asyncio.sleep(3600)
        finally:
            await worker.close()

    asyncio.run(_run())


if __name__ == "__main__":
    main()
