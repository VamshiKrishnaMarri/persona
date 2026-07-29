"""
The CanonicalHuman builder + anthropometric constants.

This is the one place the source-of-truth shape is assembled, so both the queue
pipeline (via `BodyReconstructionStage`) and the FastAPI body-estimate surface
produce identical, contract-correct output. The shape MUST match
packages/types/src/human-core.ts (`CanonicalHuman`).
"""
from __future__ import annotations

from typing import Any

CANONICAL_HUMAN_SCHEMA_VERSION = 1
PIPELINE_VERSION = "human-core@1"

# Rough anthropometric ratios (× height) — mirrors the Node MockPerceptionProvider.
RATIO: dict[str, float] = {
    "chest": 0.52,
    "waist": 0.45,
    "hip": 0.53,
    "inseam": 0.45,
    "shoulder": 0.245,
    "sleeve": 0.34,
    "neck": 0.20,
    "thigh": 0.31,
}


def base_confidence(job: dict[str, Any]) -> float:
    """Honest, image-count-driven confidence for the mock (real perception raises it)."""
    n_images = len(job.get("imageRefs") or [])
    return 0.45 if n_images >= 2 else 0.30


def build_canonical_human(
    job: dict[str, Any],
    *,
    segmentation_ref: str | None = None,
    pose: list[dict[str, Any]] | None = None,
    confidence: float | None = None,
) -> dict[str, Any]:
    """Assemble a CanonicalHuman from the job's height (+ optional weight).

    A real perception stack (seg/parse/pose/depth) fills the measurements from
    photos and raises confidence; the mock derives them from height with honest
    low confidence. ``segmentation_ref``/``pose``/``confidence`` let upstream
    stages fold their outputs in without this helper knowing how they were made.
    """
    from .stage import StageError  # local import avoids a cycle at module load

    height = float(job.get("heightCm") or 0)
    if height <= 0:
        raise StageError("heightCm is required to scale the body", retryable=False)
    weight = job.get("weightKg")
    conf = base_confidence(job) if confidence is None else confidence

    measurements = {
        site: {"valueCm": round(ratio * height, 1), "confidence": conf}
        for site, ratio in RATIO.items()
    }
    bmi = round(weight / (height / 100) ** 2, 1) if weight else None
    return {
        "schemaVersion": CANONICAL_HUMAN_SCHEMA_VERSION,
        "heightCm": height,
        "weightKg": weight,
        "estimatedMeasurements": measurements,
        "bodyShape": {
            "shoulderWidthCm": round(RATIO["shoulder"] * height, 1),
            "torsoRatio": 0.30,
            "legRatio": 0.47,
            "bmi": bmi,
            "build": None
            if bmi is None
            else ("slim" if bmi < 20 else "average" if bmi < 27 else "broad"),
        },
        "pose": pose or [],
        "segmentationRef": segmentation_ref,
        "confidence": conf,
        "metadata": {
            "pipelineVersion": PIPELINE_VERSION,
            "perceptionProvider": "mock-worker",
            "bodyModelProvider": "mock-worker",
        },
    }
