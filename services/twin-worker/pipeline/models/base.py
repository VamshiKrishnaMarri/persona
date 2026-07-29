"""
Base for model-backed stages: real inference with graceful degradation.

A `ModelStage` wraps an OSS model but keeps the mock as a `fallback`. When the
model's dependencies, weights, or device are unavailable — CI without a GPU, a
box where weights were never fetched — it transparently runs the fallback so the
pipeline still yields a CanonicalHuman, and annotates provenance so the
degradation is NEVER silent. This is what lets each model land in its own commit
and be validated here (gating + fallback + the model→artifact plumbing, via an
injected fake model) while weight-backed inference is validated later on a GPU.

Heavy imports (torch, transformers, mmcv, bpy, …) MUST stay lazy — inside
`availability()`/`load_model()`/`infer()` — so importing a stage class never
requires the model stack.
"""
from __future__ import annotations

import os
from dataclasses import dataclass
from typing import Any

from ..context import TwinPipelineContext
from ..stage import Stage, StageError, StageResult


@dataclass
class Availability:
    """Whether a model can actually run here; `reason` explains a `False`."""

    ok: bool
    reason: str = ""


def torch_device(prefer: str | None = None) -> tuple[bool, str]:
    """Best available torch device, or (False, reason) when torch is absent.

    Returns (True, "cuda"|"mps"|"cpu") — real inference generally needs cuda; a
    subclass may still refuse cpu in `availability()` if it would be too slow.
    """
    try:
        import torch
    except Exception as exc:  # noqa: BLE001 — any import/runtime failure ⇒ unavailable
        return False, f"torch unavailable ({type(exc).__name__})"
    if prefer:
        return True, prefer
    if torch.cuda.is_available():
        return True, "cuda"
    mps = getattr(getattr(torch, "backends", None), "mps", None)
    if mps is not None and mps.is_available():
        return True, "mps"
    return True, "cpu"


def load_primary_image(ctx: TwinPipelineContext) -> Any:
    """Load the job's primary source image (front view preferred) as RGB PIL.

    Production wires an R2 client to fetch bytes by `storageKey`; a `localPath`
    is supported for GPU-box smoke tests. Raises a non-retryable StageError when
    no usable image is present so the runner records it rather than crashing.
    """
    from PIL import Image

    refs = ctx.job.get("imageRefs") or []
    if not refs:
        raise StageError("no imageRefs available", retryable=False)
    front = next((r for r in refs if isinstance(r, dict) and r.get("view") == "front"), refs[0])
    path = front.get("localPath") or front.get("storageKey") if isinstance(front, dict) else None
    if not path or not os.path.exists(path):
        raise StageError(f"image not fetchable: {path!r}", retryable=False)
    return Image.open(path).convert("RGB")


class ModelStage(Stage):
    """A `Stage` backed by an OSS model, degrading to a mock fallback.

    Subclasses implement the four hooks; the base owns gating, lazy load,
    fallback, and provenance so every model behaves consistently:
      availability() -> Availability   deps/weights/device present?
      load_model()   -> Any            build + warm the model (cached on self)
      infer(model, ctx) -> Any         run it; return the raw output
      to_result(raw, ctx) -> StageResult  raw → artifact(s) + calibrated confidence
    """

    backend: str = "model"  # provenance label recorded on the artifact

    def __init__(
        self,
        fallback: Stage,
        *,
        model: Any = None,
        weights: str | None = None,
        device: str | None = None,
        force_fallback: bool = False,
    ) -> None:
        self.fallback = fallback
        self._model = model  # inject a (fake) model in tests to exercise plumbing
        self.weights = weights
        self.device = device
        self.force_fallback = force_fallback

    # ---- subclass hooks (heavy imports go INSIDE these) ----
    def availability(self) -> Availability:  # pragma: no cover - overridden
        raise NotImplementedError

    def load_model(self) -> Any:  # pragma: no cover - overridden
        raise NotImplementedError

    def infer(self, model: Any, ctx: TwinPipelineContext) -> Any:  # pragma: no cover
        raise NotImplementedError

    def to_result(self, raw: Any, ctx: TwinPipelineContext) -> StageResult:  # pragma: no cover
        raise NotImplementedError

    # ---- the framework-facing entry point ----
    def run(self, ctx: TwinPipelineContext) -> StageResult:
        if self.force_fallback:
            return self._degrade(ctx, "forced fallback")
        if self._model is None:
            avail = self.availability()
            if not avail.ok:
                return self._degrade(ctx, avail.reason)
            try:
                self._model = self.load_model()
            except Exception as exc:  # noqa: BLE001 — weights missing/corrupt ⇒ degrade, don't crash
                return self._degrade(ctx, f"load failed: {type(exc).__name__}: {exc}")
        # Real inference. A StageError here bubbles to the runner's retry/fail logic.
        raw = self.infer(self._model, ctx)
        result = self.to_result(raw, ctx)
        outputs = {**result.outputs, f"{self.name}Backend": self.backend}
        return StageResult(result.status, result.confidence, outputs, result.note)

    def _degrade(self, ctx: TwinPipelineContext, reason: str) -> StageResult:
        base = self.fallback.run(ctx)
        note = f"degraded to mock: {reason}"
        ctx.log(f"[{self.name}] {note}")
        outputs = {**base.outputs, f"{self.name}Backend": f"mock-fallback ({reason})"}
        return StageResult(base.status, base.confidence, outputs, note)
