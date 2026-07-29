"""
Mock pipeline stages for the Human Core twin-worker.

Each stage is independently testable, fails gracefully, exposes confidence, and
is replaceable — exactly the contract real OSS models (BiRefNet, SCHP, RTMPose,
Metric3D, Anny) will honour when they replace these mocks one at a time. Until
then these produce a deterministic CanonicalHuman so the *execution boundary*
(API -> BullMQ -> worker -> CanonicalHuman -> storage) can be proven without a GPU.

The output shape MUST match packages/types/src/human-core.ts (CanonicalHuman).
"""
from __future__ import annotations

from typing import Any, Callable

CANONICAL_HUMAN_SCHEMA_VERSION = 1
PIPELINE_VERSION = "human-core@1"

# Ordered stages shared with the app (packages/types TWIN_STAGES).
STAGES: list[str] = [
    "validating",
    "segmenting",
    "human_parsing",
    "pose_estimation",
    "depth_estimation",
    "body_reconstruction",
    "rigging",
    "exporting",
]

# Rough anthropometric ratios (x height) — mirrors the Node MockPerceptionProvider.
_RATIO = {
    "chest": 0.52, "waist": 0.45, "hip": 0.53, "inseam": 0.45,
    "shoulder": 0.245, "sleeve": 0.34, "neck": 0.20, "thigh": 0.31,
}


class StageError(Exception):
    """An expected, recoverable stage failure — recorded, never a crash."""


def build_canonical_human(job: dict[str, Any]) -> dict[str, Any]:
    """Assemble a CanonicalHuman from the job's height (+optional weight).

    A real perception stack (seg/parse/pose/depth) fills this from photos and
    raises confidence; the mock derives it from height with honest low confidence.
    """
    height = float(job.get("heightCm") or 0)
    if height <= 0:
        raise StageError("heightCm is required to scale the body")
    weight = job.get("weightKg")
    n_images = len(job.get("imageRefs") or [])
    conf = 0.45 if n_images >= 2 else 0.30

    measurements = {
        site: {"valueCm": round(ratio * height, 1), "confidence": conf}
        for site, ratio in _RATIO.items()
    }
    bmi = round(weight / (height / 100) ** 2, 1) if weight else None
    return {
        "schemaVersion": CANONICAL_HUMAN_SCHEMA_VERSION,
        "heightCm": height,
        "weightKg": weight,
        "estimatedMeasurements": measurements,
        "bodyShape": {
            "shoulderWidthCm": round(_RATIO["shoulder"] * height, 1),
            "torsoRatio": 0.30,
            "legRatio": 0.47,
            "bmi": bmi,
            "build": None if bmi is None else ("slim" if bmi < 20 else "average" if bmi < 27 else "broad"),
        },
        "pose": [],
        "segmentationRef": None,
        "confidence": conf,
        "metadata": {
            "pipelineVersion": PIPELINE_VERSION,
            "perceptionProvider": "mock-worker",
            "bodyModelProvider": "mock-worker",
        },
    }


def run_pipeline(job: dict[str, Any], on_stage: Callable[[str, int], None]) -> dict[str, Any]:
    """Run all stages, reporting progress; returns the CanonicalHuman.

    `on_stage(stage, pct)` streams progress back to the API. Real stages slot in
    here one at a time behind the same signature.
    """
    total = len(STAGES)
    human: dict[str, Any] | None = None
    for i, stage in enumerate(STAGES):
        pct = round((i / total) * 100)
        on_stage(stage, pct)
        if stage == "body_reconstruction":
            human = build_canonical_human(job)
    if human is None:
        human = build_canonical_human(job)
    return human
