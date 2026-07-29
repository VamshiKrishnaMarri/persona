"""
Twin Pipeline framework — a generic, model-agnostic execution harness for the
Human Core worker.

Every perception, reconstruction, and export step is a `Stage` operating on a
shared `TwinPipelineContext`. The `Pipeline` runner owns retries, timing,
per-attempt timeouts, cooperative cancellation, confidence aggregation, and
metrics — so a stage only does its one job, and swapping a mock for a real OSS
model is a single `pipeline.replace(name, stage)` call.

Public API is re-exported here; internal modules may move without breaking
callers that import from ``pipeline``.
"""
from __future__ import annotations

from .canonical import (
    CANONICAL_HUMAN_SCHEMA_VERSION,
    PIPELINE_VERSION,
    RATIO,
    base_confidence,
    build_canonical_human,
)
from .context import CancellationToken, CancelledError, TwinPipelineContext
from .metrics import PipelineMetrics, StageMetric
from .mock_stages import STAGE_NAMES, build_default_pipeline, default_stages
from .runner import Pipeline, PipelineResult, StageEvent, weakest_link
from .stage import Stage, StageError, StageResult, StageStatus, StageTimeout

__all__ = [
    # context + cancellation
    "TwinPipelineContext",
    "CancellationToken",
    "CancelledError",
    # stage contract
    "Stage",
    "StageResult",
    "StageStatus",
    "StageError",
    "StageTimeout",
    # metrics
    "StageMetric",
    "PipelineMetrics",
    # runner
    "Pipeline",
    "PipelineResult",
    "StageEvent",
    "weakest_link",
    # defaults + canonical
    "build_default_pipeline",
    "default_stages",
    "STAGE_NAMES",
    "build_canonical_human",
    "base_confidence",
    "RATIO",
    "PIPELINE_VERSION",
    "CANONICAL_HUMAN_SCHEMA_VERSION",
]
