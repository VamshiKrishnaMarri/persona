"""
Human Core twin-worker — consumes `twin.generate` jobs from BullMQ (Redis),
runs the (mock) pipeline stages, produces a CanonicalHuman, stores it, and
reports stage progress. This is the self-hosted GPU service in the frozen
architecture (docs/0024 ADR-003); real OSS models replace the mock stages one
at a time. Runs with ZERO GPU/models today so the execution boundary is provable.

Boundary contract (must match the NestJS side):
  Queue name:  "twin-generate"
  Job data:    { twinId, userId, heightCm, weightKg?, imageRefs: [{view, storageKey}] }
  Progress:    job.updateProgress({ stage, pct, message })   # matches TwinProgress
  Result:      { canonicalHuman, storageKey }                # written to storage + returned
"""
from __future__ import annotations

import asyncio
import json
import os
from typing import Any

from bullmq import Worker  # bullmq (python) — Apache-2.0

from stages import run_pipeline, StageError

REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379")
QUEUE_NAME = os.environ.get("TWIN_QUEUE", "twin-generate")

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

    async def report(stage: str, pct: int) -> None:
        await job.updateProgress({"stage": stage, "pct": pct, "message": STAGE_LABELS.get(stage, stage)})

    def on_stage(stage: str, pct: int) -> None:
        # bridge sync stage callback → async progress (best-effort)
        asyncio.get_event_loop().create_task(report(stage, pct))

    try:
        human = run_pipeline(data, on_stage)
        key = store_canonical_human(twin_id, user_id, human)
        await report("exporting", 95)
        print(f"[twin-worker] job {job.id} ready → {key}")
        return {"canonicalHuman": human, "storageKey": key}
    except StageError as e:
        # Expected failure → surfaced as a failed result, never a crash.
        print(f"[twin-worker] job {job.id} failed: {e}")
        raise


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
