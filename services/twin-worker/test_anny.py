"""
Anny body stage — validated independently WITHOUT Blender/assets.

Covers availability gating (bpy absent here), graceful fallback to the mock
reconstruction, and the fit → CanonicalHuman-enrichment + CanonicalBody-artifact
plumbing via an injected fake model. Also asserts the full all-models pipeline
still yields a complete CanonicalHuman where every model degrades to its mock.
"""
from __future__ import annotations

from pipeline import StageStatus, TwinPipelineContext
from pipeline.mock_stages import BodyReconstructionStage
from pipeline.models import AnnyBodyStage, build_model_pipeline


def ctx(**job) -> TwinPipelineContext:
    return TwinPipelineContext(job=job or {"twinId": "t1", "heightCm": 178, "weightKg": 72, "imageRefs": [1, 2]})


FAKE_FIT = {
    "shapeParams": {"height": 178.0, "shoulderWidth": 44.0, "chestGirth": 98.0},
    "refinedMeasurements": {"chest": {"valueCm": 98.0, "confidence": 0.9}},
    "rig": {"skeleton": "anny", "boneCount": 52, "blendshapeCount": 8},
    "meshRef": "anny://body/t1.glb",
    "modelVersion": "anny@2",
    "confidence": 0.86,
}


def test_unavailable_without_bpy():
    avail = AnnyBodyStage(BodyReconstructionStage()).availability()
    assert avail.ok is False and "bpy" in avail.reason.lower()


def test_falls_back_to_mock_and_still_builds_human():
    c = ctx()
    result = AnnyBodyStage(BodyReconstructionStage()).run(c)
    assert result.status == StageStatus.OK
    assert c.human is not None and c.human["heightCm"] == 178  # mock built the human
    assert result.outputs["body_reconstructionBackend"].startswith("mock-fallback")


def test_injected_fit_enriches_human_and_emits_canonical_body(monkeypatch):
    stage = AnnyBodyStage(BodyReconstructionStage(), model=object())
    monkeypatch.setattr(stage, "infer", lambda model, c: FAKE_FIT)
    c = ctx()  # default job: twinId="t1", heightCm=178, weightKg=72
    out = stage.run(c)

    # Provenance + confidence from the real fit.
    assert out.outputs["body_reconstructionBackend"] == "anny"
    assert out.confidence == 0.86

    # CanonicalHuman is the source of truth: refined measurement folded in.
    assert c.human["metadata"]["bodyModelProvider"] == "anny"
    assert c.human["estimatedMeasurements"]["chest"] == {"valueCm": 98.0, "confidence": 0.9}
    assert c.human["confidence"] == 0.86

    # Provider-agnostic CanonicalBody artifact for the downstream avatar/GLB.
    body = out.outputs["body"]
    assert body["provider"] == "anny" and body["modelVersion"] == "anny@2"
    assert body["meshRef"] == "anny://body/t1.glb"
    assert body["rig"]["blendshapeCount"] == 8
    assert body["shapeParams"]["chestGirth"] == 98.0


def test_pipeline_wires_anny_and_full_model_pipeline_degrades_cleanly():
    pipeline = build_model_pipeline()
    assert type(pipeline.stages[5]).__name__ == "AnnyBodyStage"  # slot 5 = body_reconstruction
    # Every slot with a model is a ModelStage; names/order preserved.
    assert pipeline.stage_names() == [
        "validating", "segmenting", "human_parsing", "pose_estimation",
        "depth_estimation", "body_reconstruction", "rigging", "exporting",
    ]
    c = ctx(twinId="t9", heightCm=180, imageRefs=[1, 2])
    result = pipeline.run(c)
    # No torch/rtmlib/bpy here ⇒ all models degrade ⇒ still a complete human.
    assert result.status == "ready"
    assert result.human["heightCm"] == 180
    for slot in ("segmenting", "human_parsing", "pose_estimation", "depth_estimation", "body_reconstruction"):
        assert c.get_artifact(f"{slot}Backend").startswith("mock-fallback")
