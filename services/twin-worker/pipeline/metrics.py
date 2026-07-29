"""
Per-stage and per-run metrics for observability.

Every stage produces a `StageMetric` (attempts, duration, status, confidence,
error); the run aggregates them into `PipelineMetrics` (total time, overall
confidence, status). `as_dict()` yields a plain JSON-safe structure the worker
attaches to the job result so latency/quality is queryable without a debugger.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from .stage import StageStatus


@dataclass
class StageMetric:
    name: str
    status: StageStatus
    attempts: int
    duration_ms: float
    confidence: float | None = None
    error: str | None = None

    def as_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "status": self.status.value,
            "attempts": self.attempts,
            "durationMs": self.duration_ms,
            "confidence": self.confidence,
            "error": self.error,
        }


@dataclass
class PipelineMetrics:
    stages: list[StageMetric] = field(default_factory=list)
    total_ms: float = 0.0
    overall_confidence: float | None = None
    status: str = "ok"  # "ok" | "failed" | "cancelled"

    def add(self, metric: StageMetric) -> None:
        self.stages.append(metric)

    @property
    def failed(self) -> list[StageMetric]:
        return [m for m in self.stages if m.status == StageStatus.FAILED]

    @property
    def total_attempts(self) -> int:
        return sum(m.attempts for m in self.stages)

    def as_dict(self) -> dict[str, Any]:
        return {
            "status": self.status,
            "totalMs": round(self.total_ms, 2),
            "overallConfidence": self.overall_confidence,
            "totalAttempts": self.total_attempts,
            "stages": [m.as_dict() for m in self.stages],
        }
