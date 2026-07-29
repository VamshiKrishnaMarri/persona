"""
Mock implementations of every pipeline slot, plus `build_default_pipeline()`.

These run with ZERO GPU/models so the execution boundary
(Mobile → NestJS → BullMQ → worker → CanonicalHuman → storage) is provable
end-to-end. Each is a real `Stage`: deterministic, graceful, confidence-exposing,
and — crucially — replaceable one at a time by an OSS model:

    validating         → (input guard; stays mock)
    segmenting         → BiRefNet
    human_parsing      → SCHP
    pose_estimation    → RTMPose
    depth_estimation   → Metric3D
    body_reconstruction→ Anny
    rigging / exporting→ (asset finishing; stay mock for now)

Each mock writes the artifact its real counterpart will produce (a ref/placeholder)
so downstream stages already consume the right shape before the model lands.
"""
from __future__ import annotations

from typing import Any

from .canonical import base_confidence, build_canonical_human
from .context import TwinPipelineContext
from .runner import Pipeline
from .stage import Stage, StageError, StageResult

# The ordered slots — MUST match packages/types TWIN_STAGES (minus queued/ready/failed).
STAGE_NAMES: list[str] = [
    "validating",
    "segmenting",
    "human_parsing",
    "pose_estimation",
    "depth_estimation",
    "body_reconstruction",
    "rigging",
    "exporting",
]


class ValidatingStage(Stage):
    name = "validating"

    def run(self, ctx: TwinPipelineContext) -> StageResult:
        height = float(ctx.job.get("heightCm") or 0)
        if height <= 0:
            # Deterministic bad input — a retry cannot fix it.
            raise StageError("heightCm is required to scale the body", retryable=False)
        n_images = len(ctx.job.get("imageRefs") or [])
        ctx.set_artifact("imageCount", n_images)
        return StageResult.ok(confidence=0.95, note=f"{n_images} image(s), height={height}cm")


class SegmentingStage(Stage):
    """Mock BiRefNet — isolates the subject from the background."""

    name = "segmenting"

    def run(self, ctx: TwinPipelineContext) -> StageResult:
        twin_id = ctx.job.get("twinId", "unknown")
        ref = f"mock://segmentation/{twin_id}.png"
        return StageResult.ok(confidence=0.80, outputs={"segmentationRef": ref})


class HumanParsingStage(Stage):
    """Mock SCHP — labels body parts / garment regions."""

    name = "human_parsing"

    def run(self, ctx: TwinPipelineContext) -> StageResult:
        parsing = {"labels": ["head", "torso", "left_arm", "right_arm", "left_leg", "right_leg"]}
        return StageResult.ok(confidence=0.75, outputs={"parsing": parsing})


class PoseEstimationStage(Stage):
    """Mock RTMPose — a neutral standing pose with normalised keypoints."""

    name = "pose_estimation"

    def run(self, ctx: TwinPipelineContext) -> StageResult:
        pose = [
            {
                "view": "front",
                "keypoints": [
                    {"name": "nose", "x": 0.5, "y": 0.12, "z": None, "score": 0.9},
                    {"name": "left_shoulder", "x": 0.42, "y": 0.26, "z": None, "score": 0.88},
                    {"name": "right_shoulder", "x": 0.58, "y": 0.26, "z": None, "score": 0.88},
                    {"name": "left_hip", "x": 0.45, "y": 0.55, "z": None, "score": 0.85},
                    {"name": "right_hip", "x": 0.55, "y": 0.55, "z": None, "score": 0.85},
                ],
            }
        ]
        return StageResult.ok(confidence=0.70, outputs={"pose": pose})


class DepthEstimationStage(Stage):
    """Mock Metric3D — a metric depth signal (placeholder ref)."""

    name = "depth_estimation"

    def run(self, ctx: TwinPipelineContext) -> StageResult:
        twin_id = ctx.job.get("twinId", "unknown")
        ref = f"mock://depth/{twin_id}.npy"
        return StageResult.ok(confidence=0.65, outputs={"depthRef": ref})


class BodyReconstructionStage(Stage):
    """Mock Anny — folds every perception artifact into the CanonicalHuman."""

    name = "body_reconstruction"

    def run(self, ctx: TwinPipelineContext) -> StageResult:
        conf = base_confidence(ctx.job)
        human = build_canonical_human(
            ctx.job,
            segmentation_ref=ctx.get_artifact("segmentationRef"),
            pose=ctx.get_artifact("pose"),
            confidence=conf,
        )
        ctx.human = human
        return StageResult.ok(confidence=conf, note="canonical human assembled")


class RiggingStage(Stage):
    """Mock rig — records skeleton metadata for the downstream avatar/GLB."""

    name = "rigging"

    def run(self, ctx: TwinPipelineContext) -> StageResult:
        rig = {"skeleton": "anny", "boneCount": 52, "blendshapeCount": 0}
        return StageResult.ok(confidence=0.90, outputs={"rig": rig})


class ExportingStage(Stage):
    """Mock export — the CanonicalHuman is the artifact; real export writes a mesh."""

    name = "exporting"

    def run(self, ctx: TwinPipelineContext) -> StageResult:
        if ctx.human is None:
            raise StageError("nothing to export — reconstruction did not run", retryable=False)
        return StageResult.ok(confidence=0.98, note="canonical human ready for export")


def default_stages() -> list[Stage]:
    return [
        ValidatingStage(),
        SegmentingStage(),
        HumanParsingStage(),
        PoseEstimationStage(),
        DepthEstimationStage(),
        BodyReconstructionStage(),
        RiggingStage(),
        ExportingStage(),
    ]


def build_default_pipeline() -> Pipeline:
    """The all-mock pipeline. Each OSS model is introduced by replacing one slot,
    e.g. ``build_default_pipeline().replace("segmenting", BiRefNetStage())``."""
    return Pipeline(default_stages())
