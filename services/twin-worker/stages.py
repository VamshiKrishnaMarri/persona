"""
Backward-compatibility shim.

The real implementation now lives in the `pipeline/` framework package. This
module preserves the original flat API (`STAGES`, `build_canonical_human`,
`run_pipeline`, `StageError`) so `app.py`, `worker.py`, and existing callers keep
working while everything runs on the generic pipeline underneath.
"""
from __future__ import annotations

from typing import Any, Callable

from pipeline import (
    PIPELINE_VERSION,
    STAGE_NAMES,
    StageError,
    TwinPipelineContext,
    build_canonical_human,
    build_default_pipeline,
)

# Legacy ordered stage list (unchanged shape).
STAGES: list[str] = list(STAGE_NAMES)

__all__ = ["STAGES", "PIPELINE_VERSION", "StageError", "build_canonical_human", "run_pipeline"]


def run_pipeline(job: dict[str, Any], on_stage: Callable[[str, int], None]) -> dict[str, Any]:
    """Run the default (all-mock) pipeline, bridging stage events to the legacy
    ``on_stage(stage, pct)`` callback; returns the CanonicalHuman. Raises
    ``StageError`` if the run fails — same contract as before."""
    pipeline = build_default_pipeline()
    ctx = TwinPipelineContext(job=job)
    ctx.emit = lambda event: on_stage(event.stage, event.pct)
    result = pipeline.run(ctx)
    if result.status != "ready" or result.human is None:
        raise StageError(result.error or f"pipeline {result.status}")
    return result.human
