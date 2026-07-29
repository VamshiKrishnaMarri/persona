"""
Tests for the generic Twin Pipeline framework (no Redis/GPU).

Covers the six required capabilities — retries, timing, confidence reporting,
metrics, cancellation, stage replacement — plus the framework contract
(graceful failure, artifact passing) and the all-mock pipeline end-to-end.
"""
from __future__ import annotations

import time

import pytest

from pipeline import (
    CancellationToken,
    Pipeline,
    Stage,
    StageError,
    StageResult,
    StageStatus,
    TwinPipelineContext,
    build_default_pipeline,
)
from pipeline.mock_stages import STAGE_NAMES


# --- test helpers -----------------------------------------------------------
def ctx(**job) -> TwinPipelineContext:
    events = []
    c = TwinPipelineContext(job=job or {"heightCm": 178, "imageRefs": [1, 2], "twinId": "t1"})
    c.emit = events.append
    c.events = events  # type: ignore[attr-defined]  # convenience for assertions
    return c


class FlakyStage(Stage):
    """Fails `fail_times` with a retryable error, then succeeds."""

    name = "flaky"

    def __init__(self, fail_times: int, max_retries: int) -> None:
        self.fail_times = fail_times
        self.max_retries = max_retries
        self.calls = 0

    def run(self, c: TwinPipelineContext) -> StageResult:
        self.calls += 1
        if self.calls <= self.fail_times:
            raise StageError(f"transient {self.calls}")
        return StageResult.ok(confidence=0.9)


class FatalStage(Stage):
    name = "fatal"
    max_retries = 3

    def run(self, c: TwinPipelineContext) -> StageResult:
        raise StageError("bad input", retryable=False)


class BoomStage(Stage):
    """Raises an *unexpected* (non-StageError) exception."""

    name = "boom"

    def run(self, c: TwinPipelineContext) -> StageResult:
        raise ValueError("unexpected bug")


# --- retries ----------------------------------------------------------------
def test_retries_until_success_and_counts_attempts():
    stage = FlakyStage(fail_times=2, max_retries=3)
    result = Pipeline([stage]).run(ctx())
    assert result.status == "ready"
    assert stage.calls == 3  # 2 failures + 1 success
    assert result.metrics.stages[0].attempts == 3
    assert result.metrics.stages[0].status == StageStatus.OK


def test_retries_exhausted_marks_failed():
    stage = FlakyStage(fail_times=5, max_retries=2)
    result = Pipeline([stage]).run(ctx())
    assert result.status == "failed"
    assert result.failed_stage == "flaky"
    assert stage.calls == 3  # 1 + 2 retries
    assert result.metrics.stages[0].status == StageStatus.FAILED
    assert "transient" in result.metrics.stages[0].error


def test_non_retryable_failure_does_not_retry():
    stage = FatalStage()
    result = Pipeline([stage]).run(ctx())
    assert result.status == "failed"
    assert result.metrics.stages[0].attempts == 1  # not retried despite max_retries=3
    assert "bad input" in (result.error or "")


def test_unexpected_exception_is_contained_not_raised():
    result = Pipeline([BoomStage()]).run(ctx())
    assert result.status == "failed"
    assert "ValueError" in result.metrics.stages[0].error


# --- timing -----------------------------------------------------------------
def test_timing_is_recorded_per_stage_and_total():
    class SlowStage(Stage):
        name = "slow"

        def run(self, c: TwinPipelineContext) -> StageResult:
            time.sleep(0.02)
            return StageResult.ok(confidence=0.5)

    result = Pipeline([SlowStage()]).run(ctx())
    assert result.metrics.stages[0].duration_ms >= 15
    assert result.metrics.total_ms >= result.metrics.stages[0].duration_ms


# --- timeout (a facet of timing) --------------------------------------------
def test_timeout_trips_and_is_retryable():
    class HangStage(Stage):
        name = "hang"
        timeout_s = 0.05
        max_retries = 1

        def __init__(self) -> None:
            self.calls = 0

        def run(self, c: TwinPipelineContext) -> StageResult:
            self.calls += 1
            time.sleep(0.3)
            return StageResult.ok()

    stage = HangStage()
    result = Pipeline([stage]).run(ctx())
    assert result.status == "failed"
    assert stage.calls == 2  # timed out, retried once, timed out again
    assert "exceeded" in result.metrics.stages[0].error


# --- confidence reporting ---------------------------------------------------
def test_overall_confidence_is_weakest_link_and_stamped_on_human():
    class Human(Stage):
        name = "body_reconstruction"

        def run(self, c: TwinPipelineContext) -> StageResult:
            c.human = {"confidence": 0.99}
            return StageResult.ok(confidence=0.4)

    class Strong(Stage):
        name = "strong"

        def run(self, c: TwinPipelineContext) -> StageResult:
            return StageResult.ok(confidence=0.9)

    result = Pipeline([Strong(), Human()]).run(ctx())
    assert result.metrics.overall_confidence == pytest.approx(0.4)  # min(0.9, 0.4)
    assert result.human["confidence"] == pytest.approx(0.4)  # stamped onto source of truth


# --- metrics ----------------------------------------------------------------
def test_metrics_as_dict_is_json_shaped():
    result = build_default_pipeline().run(ctx())
    d = result.metrics.as_dict()
    assert d["status"] == "ok"
    assert isinstance(d["stages"], list) and len(d["stages"]) == len(STAGE_NAMES)
    assert set(d["stages"][0]) == {"name", "status", "attempts", "durationMs", "confidence", "error"}
    assert d["totalAttempts"] >= len(STAGE_NAMES)


# --- cancellation -----------------------------------------------------------
def test_cancellation_before_a_stage_stops_the_run():
    token = CancellationToken()

    class First(Stage):
        name = "first"

        def run(self, c: TwinPipelineContext) -> StageResult:
            c.cancel_token.cancel("user backed out")  # cancel mid-run
            return StageResult.ok(confidence=0.8)

    class Second(Stage):
        name = "second"

        def __init__(self) -> None:
            self.ran = False

        def run(self, c: TwinPipelineContext) -> StageResult:
            self.ran = True
            return StageResult.ok()

    second = Second()
    c = TwinPipelineContext(job={}, cancel_token=token)
    result = Pipeline([First(), second]).run(c)
    assert result.status == "cancelled"
    assert result.error == "user backed out"
    assert second.ran is False  # never reached the second stage
    assert len(result.metrics.stages) == 1


def test_cancellation_checked_before_first_stage():
    token = CancellationToken()
    token.cancel("already cancelled")

    class Never(Stage):
        name = "never"

        def __init__(self) -> None:
            self.ran = False

        def run(self, c: TwinPipelineContext) -> StageResult:
            self.ran = True
            return StageResult.ok()

    never = Never()
    result = Pipeline([never]).run(TwinPipelineContext(job={}, cancel_token=token))
    assert result.status == "cancelled"
    assert never.ran is False


# --- stage replacement ------------------------------------------------------
def test_replace_swaps_a_slot_in_place_preserving_order():
    class FakeBiRefNet(Stage):
        name = "ignored"  # runner overwrites to the slot name

        def run(self, c: TwinPipelineContext) -> StageResult:
            return StageResult.ok(confidence=0.99, outputs={"segmentationRef": "real://seg"})

    pipeline = build_default_pipeline().replace("segmenting", FakeBiRefNet())
    assert pipeline.stage_names() == STAGE_NAMES  # order + slot names preserved
    c = ctx()
    result = pipeline.run(c)
    assert result.status == "ready"
    assert c.get_artifact("segmentationRef") == "real://seg"  # real stage's output flowed downstream


def test_replace_unknown_slot_raises():
    with pytest.raises(KeyError):
        build_default_pipeline().replace("does_not_exist", FatalStage())


# --- artifact passing between stages ----------------------------------------
def test_stage_outputs_flow_downstream_as_artifacts():
    class Producer(Stage):
        name = "producer"

        def run(self, c: TwinPipelineContext) -> StageResult:
            return StageResult.ok(outputs={"depthRef": "mock://depth"})

    seen = {}

    class Consumer(Stage):
        name = "consumer"

        def run(self, c: TwinPipelineContext) -> StageResult:
            seen["depth"] = c.get_artifact("depthRef")
            return StageResult.ok()

    Pipeline([Producer(), Consumer()]).run(ctx())
    assert seen["depth"] == "mock://depth"


# --- the all-mock pipeline end-to-end ---------------------------------------
def test_default_pipeline_produces_canonical_human_and_progress():
    c = ctx(heightCm=180, weightKg=75, imageRefs=[1, 2], twinId="t9")
    result = build_default_pipeline().run(c)
    assert result.status == "ready"
    assert result.human["heightCm"] == 180
    assert result.human["segmentationRef"] == "mock://segmentation/t9.png"  # from SegmentingStage
    assert len(result.human["pose"]) == 1  # from PoseEstimationStage
    # One progress event per stage, in order, with the shared pct formula.
    assert [e.stage for e in c.events] == STAGE_NAMES  # type: ignore[attr-defined]
    assert c.events[0].pct == 0 and c.events[-1].pct == round(7 / 8 * 100)  # type: ignore[attr-defined]


def test_default_pipeline_fails_gracefully_without_height():
    result = build_default_pipeline().run(ctx(imageRefs=[]))
    assert result.status == "failed"
    assert result.failed_stage == "validating"
    assert result.human is None
