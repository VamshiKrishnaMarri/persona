"""Independent tests for the worker's pipeline stages (no Redis/GPU needed)."""
from stages import STAGES, build_canonical_human, run_pipeline, StageError


def test_build_canonical_human_from_height():
    human = build_canonical_human({"heightCm": 178, "weightKg": 74, "imageRefs": [1, 2]})
    assert human["schemaVersion"] == 1
    assert human["heightCm"] == 178
    assert human["estimatedMeasurements"]["chest"]["valueCm"] > 0
    assert human["estimatedMeasurements"]["chest"]["confidence"] < 0.6  # derived, honest low conf
    assert human["bodyShape"]["bmi"] == round(74 / 1.78 ** 2, 1)
    assert human["metadata"]["pipelineVersion"] == "human-core@1"


def test_missing_height_fails_gracefully():
    try:
        build_canonical_human({"heightCm": 0})
        assert False, "expected StageError"
    except StageError:
        pass


def test_run_pipeline_reports_every_stage_and_returns_human():
    seen = []
    human = run_pipeline({"heightCm": 180, "imageRefs": []}, lambda s, p: seen.append((s, p)))
    assert seen == [(s, round(i / len(STAGES) * 100)) for i, s in enumerate(STAGES)]
    assert human["heightCm"] == 180


if __name__ == "__main__":
    test_build_canonical_human_from_height()
    test_missing_height_fails_gracefully()
    test_run_pipeline_reports_every_stage_and_returns_human()
    print("twin-worker stage tests: OK")
