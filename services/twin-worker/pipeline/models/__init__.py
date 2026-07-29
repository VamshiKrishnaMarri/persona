"""
OSS model-backed stages + a builder that plugs them into the pipeline.

Each model fills one slot and keeps its mock as the graceful fallback (see
`base.ModelStage`). `build_model_pipeline()` starts from the all-mock pipeline
and replaces every slot for which a model has been integrated so far — so on a
box without weights/GPU it behaves exactly like the mock pipeline, and on a GPU
box it runs the real models. Models are added here one at a time, each in its own
commit.
"""
from __future__ import annotations

from ..mock_stages import (
    BodyReconstructionStage,
    DepthEstimationStage,
    HumanParsingStage,
    PoseEstimationStage,
    SegmentingStage,
    build_default_pipeline,
)
from ..runner import Pipeline
from .anny import AnnyBodyStage
from .base import Availability, ModelStage, torch_device
from .birefnet import BiRefNetStage
from .metric3d import Metric3dStage
from .rtmpose import RtmPoseStage
from .schp import SchpStage

__all__ = [
    "Availability",
    "ModelStage",
    "torch_device",
    "BiRefNetStage",
    "SchpStage",
    "RtmPoseStage",
    "Metric3dStage",
    "AnnyBodyStage",
    "build_model_pipeline",
]


def build_model_pipeline(**kwargs) -> Pipeline:
    """The pipeline with every integrated OSS model plugged in (mock fallback each).

    ``kwargs`` are forwarded to each `ModelStage` (e.g. ``force_fallback=True`` to
    run the mocks deterministically, or ``device=...``)."""
    pipeline = build_default_pipeline()
    pipeline.replace("segmenting", BiRefNetStage(SegmentingStage(), **kwargs))
    pipeline.replace("human_parsing", SchpStage(HumanParsingStage(), **kwargs))
    pipeline.replace("pose_estimation", RtmPoseStage(PoseEstimationStage(), **kwargs))
    pipeline.replace("depth_estimation", Metric3dStage(DepthEstimationStage(), **kwargs))
    pipeline.replace("body_reconstruction", AnnyBodyStage(BodyReconstructionStage(), **kwargs))
    return pipeline
