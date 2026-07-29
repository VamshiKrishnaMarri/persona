"""
Shared state + cooperative cancellation for the Twin Pipeline framework.

`TwinPipelineContext` is the single mutable object threaded through every stage.
Stages communicate ONLY through it — never via globals or by importing each
other — so any stage can be tested, replaced, or reordered in isolation:

  - `job`          the immutable input (twinId, userId, heightCm, weightKg?, imageRefs)
  - `artifacts`    intermediate outputs a stage produces for those downstream
                   (segmentation ref, parsing map, pose keypoints, depth, mesh…)
  - `human`        the progressively-built CanonicalHuman (source of truth)
  - `confidences`  each stage's confidence contribution (drives overall confidence)
  - `cancel_token` cooperative cancellation, checked between + within stages
  - `emit`         a progress sink the runner drives (mapped to TwinProgress upstream)
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Callable


class CancelledError(Exception):
    """Raised when a run is cancelled (checked cooperatively, never a hard kill)."""


class CancellationToken:
    """Cooperative cancellation shared between a run and its owner.

    The owner (worker, test, or an upstream signal handler) calls ``cancel()``
    from anywhere — including another thread; the runner and long stages call
    ``raise_if_cancelled()`` at safe points to bail out promptly and cleanly.
    """

    def __init__(self) -> None:
        self._cancelled = False
        self._reason: str | None = None

    def cancel(self, reason: str = "cancelled") -> None:
        self._cancelled = True
        self._reason = reason

    @property
    def cancelled(self) -> bool:
        return self._cancelled

    @property
    def reason(self) -> str | None:
        return self._reason

    def raise_if_cancelled(self) -> None:
        if self._cancelled:
            raise CancelledError(self._reason or "cancelled")


def _noop_emit(_event: Any) -> None:
    """Default progress sink — discards events until the runner wires a real one."""


@dataclass
class TwinPipelineContext:
    """The one mutable object every stage reads from and writes to (see module doc)."""

    job: dict[str, Any]
    human: dict[str, Any] | None = None
    artifacts: dict[str, Any] = field(default_factory=dict)
    confidences: dict[str, float] = field(default_factory=dict)
    cancel_token: CancellationToken = field(default_factory=CancellationToken)
    emit: Callable[[Any], None] = _noop_emit
    logs: list[str] = field(default_factory=list)

    # --- artifacts: how a stage hands work to the ones downstream ---
    def set_artifact(self, key: str, value: Any) -> None:
        self.artifacts[key] = value

    def get_artifact(self, key: str, default: Any = None) -> Any:
        return self.artifacts.get(key, default)

    # --- confidence: each stage reports how much to trust its output ---
    def contribute_confidence(self, stage: str, value: float) -> None:
        self.confidences[stage] = max(0.0, min(1.0, float(value)))

    # --- cancellation: convenience wrappers over the token ---
    def raise_if_cancelled(self) -> None:
        self.cancel_token.raise_if_cancelled()

    @property
    def cancelled(self) -> bool:
        return self.cancel_token.cancelled

    def log(self, message: str) -> None:
        self.logs.append(message)
