"""
Metric3D stage — validated independently WITHOUT weights/GPU.

Covers availability gating (torch absent here), graceful fallback + provenance,
and the depth-stats → artifact + confidence plumbing (dense vs sparse depth,
metric vs up-to-scale) via an injected fake model.
"""
from __future__ import annotations

from pipeline import StageStatus, TwinPipelineContext
from pipeline.mock_stages import DepthEstimationStage
from pipeline.models import Metric3dStage, build_model_pipeline


def ctx(**job) -> TwinPipelineContext:
    return TwinPipelineContext(job=job or {"twinId": "t1", "heightCm": 178, "imageRefs": [1, 2]})


def test_unavailable_without_torch():
    avail = Metric3dStage(DepthEstimationStage()).availability()
    assert avail.ok is False and "torch" in avail.reason


def test_falls_back_to_mock_with_provenance():
    result = Metric3dStage(DepthEstimationStage()).run(ctx(twinId="t2"))
    assert result.status == StageStatus.OK
    assert result.outputs["depthRef"] == "mock://depth/t2.npy"  # mock output flows
    assert result.outputs["depth_estimationBackend"].startswith("mock-fallback")


def test_injected_model_dense_depth_high_confidence(monkeypatch):
    stage = Metric3dStage(DepthEstimationStage(), model=object())
    raw = {"validFraction": 1.0, "medianDepthM": 2.4, "metric": True}
    monkeypatch.setattr(stage, "infer", lambda model, c: raw)
    out = stage.run(ctx(twinId="t5"))
    assert out.outputs["depth_estimationBackend"] == "metric3d"
    assert out.outputs["depthRef"] == "metric3d://depth/t5.npy"
    assert out.outputs["depthIsMetric"] is True
    assert out.confidence == 0.95  # 0.5 + 0.45*1.0
    assert "metric depth" in out.note


def test_to_result_confidence_scales_with_valid_fraction():
    stage = Metric3dStage(DepthEstimationStage())
    assert stage.to_result({"validFraction": 0.0}, ctx()).confidence == 0.5
    assert stage.to_result({"validFraction": 0.5}, ctx()).confidence == 0.725
    up = stage.to_result({"validFraction": 0.8, "metric": False}, ctx())
    assert "up-to-scale" in up.note and up.outputs["depthIsMetric"] is False


def test_pipeline_wires_metric3d_into_depth_slot():
    pipeline = build_model_pipeline()
    assert type(pipeline.stages[4]).__name__ == "Metric3dStage"  # slot 4 = depth_estimation
    assert pipeline.stage_names()[4] == "depth_estimation"
    c = ctx()
    result = pipeline.run(c)
    assert result.status == "ready"
    assert c.get_artifact("depth_estimationBackend").startswith("mock-fallback")
