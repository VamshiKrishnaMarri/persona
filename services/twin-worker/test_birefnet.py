"""
BiRefNet stage — validated independently WITHOUT weights/GPU.

Covers: availability gating (torch/weights absent here), graceful fallback to the
mock with provenance, forced fallback, and the raw-mask → segmentation-artifact
plumbing + confidence calibration via an injected fake model. Weight-backed
inference is validated separately on a GPU box (set BIREFNET_WEIGHTS).
"""
from __future__ import annotations

import pytest

from pipeline import Pipeline, StageStatus, TwinPipelineContext
from pipeline.mock_stages import SegmentingStage
from pipeline.models import BiRefNetStage, build_model_pipeline
from pipeline.models.birefnet import _coverage_confidence


def ctx(**job) -> TwinPipelineContext:
    return TwinPipelineContext(job=job or {"twinId": "t1", "heightCm": 178, "imageRefs": [1, 2]})


class FakeMask:
    """Stands in for a torch mask tensor: exposes .mean() like a tensor does."""

    def __init__(self, value: float) -> None:
        self._value = value

    def mean(self) -> float:
        return self._value


# --- availability gating (no torch/weights in this env) ---------------------
def test_unavailable_without_torch_or_weights():
    avail = BiRefNetStage(SegmentingStage()).availability()
    assert avail.ok is False
    assert avail.reason  # explains why (torch unavailable / weights unset)


# --- graceful fallback ------------------------------------------------------
def test_falls_back_to_mock_and_annotates_provenance():
    c = ctx(twinId="t7")
    result = BiRefNetStage(SegmentingStage()).run(c)
    assert result.status == StageStatus.OK
    # Mock output still flows downstream …
    assert result.outputs["segmentationRef"] == "mock://segmentation/t7.png"
    # … and the degradation is recorded, never silent.
    assert result.outputs["segmentingBackend"].startswith("mock-fallback")
    assert "degraded to mock" in (result.note or "")


def test_forced_fallback_skips_the_model():
    result = BiRefNetStage(SegmentingStage(), force_fallback=True).run(ctx())
    assert result.outputs["segmentingBackend"] == "mock-fallback (forced fallback)"


# --- real inference plumbing (injected fake model) --------------------------
def test_injected_model_runs_real_path_and_labels_backend(monkeypatch):
    stage = BiRefNetStage(SegmentingStage(), model=object())  # non-None ⇒ skip load/availability
    # infer() would need torch/PIL; substitute it to return a canned mask.
    monkeypatch.setattr(stage, "infer", lambda model, c: FakeMask(0.45))
    result = stage.run(ctx(twinId="t9"))
    assert result.outputs["segmentingBackend"] == "birefnet"  # real backend, not fallback
    assert result.outputs["segmentationRef"] == "birefnet://segmentation/t9.png"
    assert result.outputs["foregroundCoverage"] == 0.45
    assert result.confidence and result.confidence > 0.9  # ~ideal silhouette coverage


def test_to_result_confidence_calibration():
    stage = BiRefNetStage(SegmentingStage())
    assert stage.to_result(FakeMask(0.45), ctx()).confidence > 0.9  # ideal
    assert stage.to_result(FakeMask(0.005), ctx()).confidence == 0.5  # near-empty mask
    assert stage.to_result(FakeMask(0.99), ctx()).confidence == 0.5  # whole-frame mask


def test_coverage_confidence_bounds():
    assert _coverage_confidence(0.0) == 0.5
    assert _coverage_confidence(1.0) == 0.5
    assert 0.5 <= _coverage_confidence(0.45) <= 0.99


# --- pipeline wiring --------------------------------------------------------
def test_build_model_pipeline_replaces_only_segmenting_and_still_produces_human():
    pipeline = build_model_pipeline()
    assert type(pipeline.stages[1]).__name__ == "BiRefNetStage"  # slot 1 = segmenting
    assert pipeline.stage_names()[1] == "segmenting"
    # No torch here ⇒ BiRefNet degrades to mock ⇒ full CanonicalHuman still produced.
    c = ctx(twinId="t1", heightCm=180, imageRefs=[1, 2])
    result = pipeline.run(c)
    assert result.status == "ready"
    assert result.human["heightCm"] == 180
    assert c.get_artifact("segmentingBackend").startswith("mock-fallback")
