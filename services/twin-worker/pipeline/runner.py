"""
The Pipeline runner — the one place that owns cross-cutting execution concerns so
stages stay simple: ordered execution, per-attempt timing, retries with backoff,
per-attempt wall-clock timeouts, cooperative cancellation (checked before and
between stages), confidence aggregation, and metrics collection.

Stage replacement is a first-class operation: `pipeline.replace(name, stage)`
swaps the implementation bound to a slot, which is exactly how each OSS model is
introduced one at a time (mock → BiRefNet → …) without touching anything else.
"""
from __future__ import annotations

import threading
import time
from dataclasses import dataclass
from typing import Any, Callable, Iterable

from .context import CancelledError, TwinPipelineContext
from .metrics import PipelineMetrics, StageMetric
from .stage import Stage, StageError, StageResult, StageStatus, StageTimeout


@dataclass
class StageEvent:
    """Progress emitted just before each stage runs (mapped to TwinProgress upstream)."""

    stage: str
    pct: int
    index: int
    total: int


@dataclass
class PipelineResult:
    human: dict[str, Any] | None
    metrics: PipelineMetrics
    status: str  # "ready" | "failed" | "cancelled"
    failed_stage: str | None = None
    error: str | None = None


ConfidenceAggregator = Callable[[Iterable[float]], "float | None"]


def weakest_link(values: Iterable[float]) -> float | None:
    """Overall confidence = the least-confident stage. A twin is only as trustworthy
    as its weakest signal, so this is the honest default; swap it per-pipeline."""
    vals = [v for v in values if v is not None]
    return min(vals) if vals else None


def _call_with_timeout(fn: Callable[[], Any], timeout_s: float | None, name: str) -> Any:
    """Run ``fn`` under a wall-clock budget. Beyond it, raise StageTimeout (the
    orphaned worker thread is a daemon and dies with the process — real stages
    should also honour ctx cancellation for prompt, clean exit)."""
    if timeout_s is None:
        return fn()
    box: dict[str, Any] = {}

    def target() -> None:
        try:
            box["value"] = fn()
        except BaseException as exc:  # noqa: BLE001 — propagated verbatim below
            box["error"] = exc

    thread = threading.Thread(target=target, daemon=True, name=f"stage:{name}")
    thread.start()
    thread.join(timeout_s)
    if thread.is_alive():
        raise StageTimeout(f"stage {name!r} exceeded {timeout_s}s")
    if "error" in box:
        raise box["error"]
    return box.get("value")


class Pipeline:
    """An ordered list of `Stage`s plus the execution policy that runs them."""

    def __init__(
        self,
        stages: list[Stage],
        *,
        confidence_aggregator: ConfidenceAggregator = weakest_link,
    ) -> None:
        self._stages: list[Stage] = list(stages)
        self._aggregate = confidence_aggregator

    # --- introspection ---
    @property
    def stages(self) -> list[Stage]:
        return list(self._stages)

    def stage_names(self) -> list[str]:
        return [s.name for s in self._stages]

    # --- stage replacement (how models are introduced one at a time) ---
    def replace(self, name: str, stage: Stage) -> "Pipeline":
        """Swap the stage bound to ``name`` in place, preserving its slot + position."""
        for i, existing in enumerate(self._stages):
            if existing.name == name:
                stage.name = name  # the slot name is authoritative
                self._stages[i] = stage
                return self
        raise KeyError(f"no stage named {name!r} to replace")

    # --- execution ---
    def run(self, ctx: TwinPipelineContext) -> PipelineResult:
        metrics = PipelineMetrics()
        total = len(self._stages)
        started = time.perf_counter()

        for i, stage in enumerate(self._stages):
            # Cancellation is checked before each stage (and again after).
            if ctx.cancel_token.cancelled:
                return self._finish(ctx, metrics, started, "cancelled", stage.name, ctx.cancel_token.reason)

            ctx.emit(StageEvent(stage.name, round((i / total) * 100), i, total))

            try:
                metric = self._run_stage(stage, ctx)
            except CancelledError as err:
                return self._finish(ctx, metrics, started, "cancelled", stage.name, str(err) or ctx.cancel_token.reason)
            metrics.add(metric)
            if metric.confidence is not None:
                ctx.contribute_confidence(stage.name, metric.confidence)

            if metric.status == StageStatus.FAILED:
                return self._finish(ctx, metrics, started, "failed", stage.name, metric.error)
            if ctx.cancel_token.cancelled:
                return self._finish(ctx, metrics, started, "cancelled", stage.name, ctx.cancel_token.reason)

        return self._finish(ctx, metrics, started, "ready")

    def _finish(
        self,
        ctx: TwinPipelineContext,
        metrics: PipelineMetrics,
        started: float,
        status: str,
        failed_stage: str | None = None,
        error: str | None = None,
    ) -> PipelineResult:
        metrics.total_ms = (time.perf_counter() - started) * 1000
        overall = self._aggregate(ctx.confidences.values())
        metrics.overall_confidence = None if overall is None else round(overall, 4)
        metrics.status = "ok" if status == "ready" else status
        # The overall confidence is stamped onto the source-of-truth human.
        if status == "ready" and ctx.human is not None and overall is not None:
            ctx.human["confidence"] = round(overall, 2)
        return PipelineResult(ctx.human, metrics, status, failed_stage, error)

    def _run_stage(self, stage: Stage, ctx: TwinPipelineContext) -> StageMetric:
        """One stage with retry/backoff, timeout, and timing. Never raises for an
        expected failure — it returns a FAILED metric so the run can decide."""
        attempts = 0
        last_error: str | None = None
        started = time.perf_counter()

        while attempts <= stage.max_retries:
            attempts += 1
            try:
                ctx.raise_if_cancelled()
                result = _call_with_timeout(lambda: stage.run(ctx), stage.timeout_s, stage.name)
                if result is None:  # a stage may just mutate ctx and return nothing
                    result = StageResult.ok()
                for key, value in result.outputs.items():
                    ctx.set_artifact(key, value)
                elapsed = round((time.perf_counter() - started) * 1000, 2)
                return StageMetric(stage.name, result.status, attempts, elapsed, result.confidence)
            except CancelledError:
                raise  # cancellation is a run-level concern; break the retry loop
            except StageError as err:
                last_error = str(err)
                if not err.retryable or attempts > stage.max_retries:
                    break
                if stage.retry_backoff_s:
                    time.sleep(stage.retry_backoff_s * attempts)
            except Exception as err:  # noqa: BLE001 — an unexpected bug must not crash the run
                last_error = f"{type(err).__name__}: {err}"
                break

        elapsed = round((time.perf_counter() - started) * 1000, 2)
        return StageMetric(stage.name, StageStatus.FAILED, attempts, elapsed, None, last_error or "failed")
