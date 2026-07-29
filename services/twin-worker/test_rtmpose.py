"""
RTMPose stage — validated independently WITHOUT the runtime/weights.

Covers availability gating (rtmlib absent here), graceful fallback + provenance,
and the keypoints → CanonicalPose-artifact + confidence plumbing via an injected
fake model (both the model-provided meanScore and the derived-mean paths).
"""
from __future__ import annotations

from pipeline import StageStatus, TwinPipelineContext
from pipeline.mock_stages import PoseEstimationStage
from pipeline.models import RtmPoseStage, build_model_pipeline
from pipeline.models.rtmpose import COCO17


def ctx(**job) -> TwinPipelineContext:
    return TwinPipelineContext(job=job or {"twinId": "t1", "heightCm": 178, "imageRefs": [1, 2]})


def _fake_keypoints():
    return [
        {"name": COCO17[i], "x": 0.5, "y": 0.1 * i, "z": None, "score": 0.9}
        for i in range(len(COCO17))
    ]


def test_unavailable_without_rtmlib():
    avail = RtmPoseStage(PoseEstimationStage()).availability()
    assert avail.ok is False and "rtmlib" in avail.reason


def test_falls_back_to_mock_with_provenance():
    result = RtmPoseStage(PoseEstimationStage()).run(ctx())
    assert result.status == StageStatus.OK
    assert result.outputs["pose"][0]["view"] == "front"  # mock pose still flows
    assert result.outputs["pose_estimationBackend"].startswith("mock-fallback")


def test_injected_model_produces_canonical_pose(monkeypatch):
    stage = RtmPoseStage(PoseEstimationStage(), model=object())
    monkeypatch.setattr(
        stage, "infer", lambda model, c: {"keypoints": _fake_keypoints(), "meanScore": 0.88}
    )
    out = stage.run(ctx())
    assert out.outputs["pose_estimationBackend"] == "rtmpose"
    assert out.confidence == 0.88
    assert out.outputs["poseScore"] == 0.88
    kpts = out.outputs["pose"][0]["keypoints"]
    assert len(kpts) == len(COCO17)
    assert kpts[0]["name"] == "nose"


def test_to_result_derives_mean_score_when_absent():
    stage = RtmPoseStage(PoseEstimationStage())
    raw = {"keypoints": [{"name": "nose", "x": 0.5, "y": 0.1, "z": None, "score": 0.6},
                         {"name": "left_eye", "x": 0.4, "y": 0.1, "z": None, "score": 0.8}]}
    out = stage.to_result(raw, ctx())
    assert out.confidence == 0.7  # mean(0.6, 0.8)


def test_pipeline_wires_rtmpose_into_pose_slot():
    pipeline = build_model_pipeline()
    assert type(pipeline.stages[3]).__name__ == "RtmPoseStage"  # slot 3 = pose_estimation
    assert pipeline.stage_names()[3] == "pose_estimation"
    c = ctx()
    result = pipeline.run(c)
    assert result.status == "ready"
    assert c.get_artifact("pose_estimationBackend").startswith("mock-fallback")
