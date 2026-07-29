"""
SCHP stage — validated independently WITHOUT weights/GPU.

Covers availability gating, graceful fallback + provenance, and the parsing →
artifact + confidence plumbing (both the model's mean-probability path and the
expected-parts-fraction path) via an injected fake model.
"""
from __future__ import annotations

from pipeline import StageStatus, TwinPipelineContext
from pipeline.mock_stages import HumanParsingStage
from pipeline.models import SchpStage, build_model_pipeline
from pipeline.models.schp import EXPECTED_PARTS


def ctx(**job) -> TwinPipelineContext:
    return TwinPipelineContext(job=job or {"twinId": "t1", "heightCm": 178, "imageRefs": [1, 2]})


def test_unavailable_without_torch_or_weights():
    avail = SchpStage(HumanParsingStage()).availability()
    assert avail.ok is False and avail.reason


def test_falls_back_to_mock_with_provenance():
    result = SchpStage(HumanParsingStage()).run(ctx())
    assert result.status == StageStatus.OK
    assert result.outputs["parsing"]["labels"]  # mock labels still flow
    assert result.outputs["human_parsingBackend"].startswith("mock-fallback")


def test_injected_model_uses_mean_prob_confidence(monkeypatch):
    stage = SchpStage(HumanParsingStage(), model=object())  # non-None ⇒ skip load/availability
    raw = {"labelIds": [0, 2, 5, 9], "meanProb": 0.82}
    monkeypatch.setattr(stage, "infer", lambda model, c: raw)
    out = stage.run(ctx(twinId="t3"))
    assert out.outputs["human_parsingBackend"] == "schp"  # real backend
    assert out.confidence == 0.82
    assert out.outputs["parsingRef"] == "schp://parsing/t3.png"
    assert out.outputs["parsing"]["labels"] == ["class_0", "class_2", "class_5", "class_9"]


def test_to_result_falls_back_to_expected_parts_fraction():
    stage = SchpStage(HumanParsingStage())
    # No meanProb ⇒ confidence = detected expected parts / total expected.
    half = list(EXPECTED_PARTS[:3])
    out = stage.to_result({"labels": half}, ctx())
    assert out.confidence == round(3 / len(EXPECTED_PARTS), 4)
    full = stage.to_result({"labels": list(EXPECTED_PARTS)}, ctx())
    assert full.confidence == 1.0


def test_pipeline_wires_schp_into_human_parsing_slot():
    pipeline = build_model_pipeline()
    assert type(pipeline.stages[2]).__name__ == "SchpStage"  # slot 2 = human_parsing
    assert pipeline.stage_names()[2] == "human_parsing"
    c = ctx()
    result = pipeline.run(c)
    assert result.status == "ready"
    assert c.get_artifact("human_parsingBackend").startswith("mock-fallback")
