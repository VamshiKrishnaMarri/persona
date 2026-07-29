"""
The common contract every pipeline step implements.

Perception (BiRefNet, SCHP, RTMPose, Metric3D), reconstruction (Anny), and
export steps are all just a `Stage`: one `run(ctx)` method that reads/writes the
shared `TwinPipelineContext` and returns a `StageResult`. Because the runner owns
retries, timing, timeout, confidence aggregation, and cancellation, a stage only
has to do its one job and report a confidence — nothing more. Swapping a mock for
a real model is replacing the instance bound to a stage `name`; no other code
changes (that is the "stage replacement" guarantee).
"""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from enum import Enum
from typing import Any

from .context import TwinPipelineContext


class StageError(Exception):
    """An expected, recoverable stage failure — recorded, never a crash.

    Retryable by default (a transient model/IO hiccup). Set ``retryable=False``
    for deterministic failures that a retry cannot fix (e.g. invalid input).
    """

    def __init__(self, message: str, *, retryable: bool = True) -> None:
        super().__init__(message)
        self.retryable = retryable


class StageTimeout(StageError):
    """A stage exceeded its per-attempt wall-clock budget (retryable)."""

    def __init__(self, message: str) -> None:
        super().__init__(message, retryable=True)


class StageStatus(str, Enum):
    OK = "ok"
    FAILED = "failed"
    SKIPPED = "skipped"


@dataclass
class StageResult:
    """What a stage returns. ``outputs`` are merged into the context's artifacts;
    ``confidence`` (0..1) contributes to the twin's overall confidence."""

    status: StageStatus = StageStatus.OK
    confidence: float | None = None
    outputs: dict[str, Any] = field(default_factory=dict)
    note: str | None = None

    @classmethod
    def ok(
        cls,
        confidence: float | None = None,
        outputs: dict[str, Any] | None = None,
        note: str | None = None,
    ) -> "StageResult":
        return cls(StageStatus.OK, confidence, outputs or {}, note)

    @classmethod
    def skipped(cls, note: str | None = None) -> "StageResult":
        return cls(StageStatus.SKIPPED, None, {}, note)


class Stage(ABC):
    """A single perception / reconstruction / export step.

    Contract: independently testable, graceful (raise ``StageError`` — never let
    an unexpected exception crash the run), confidence-exposing, and replaceable.

    Policy knobs the runner honours (a stage never implements these itself):
      ``name``            the TwinStage slot this fills — MUST match one of
                          packages/types ``TWIN_STAGES``.
      ``max_retries``     retries for a retryable failure/timeout (0 ⇒ one attempt).
      ``timeout_s``       per-attempt wall-clock budget (None ⇒ unbounded, still timed).
      ``retry_backoff_s`` base backoff, multiplied by the attempt number.
    """

    name: str = "stage"
    max_retries: int = 0
    timeout_s: float | None = None
    retry_backoff_s: float = 0.0

    @abstractmethod
    def run(self, ctx: TwinPipelineContext) -> StageResult:
        """Do the work, mutating ``ctx``; return a result (or None ⇒ OK)."""

    def describe(self) -> str:
        return f"{self.name} ({type(self).__name__})"
