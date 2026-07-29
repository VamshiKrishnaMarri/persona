"""
BiRefNet — high-precision subject segmentation/matting → the `segmenting` slot.

BiRefNet (Bilateral Reference for high-res dichotomous segmentation) isolates the
person from the background; the mask is the foundation every later perception step
relies on. Distributed on Hugging Face (`ZhengPeng7/BiRefNet`, MIT). Real
inference needs torch + the checkpoint + ideally a CUDA GPU; without them this
degrades to the mock `SegmentingStage`.

Weight-backed validation is deferred to a GPU box (set `BIREFNET_WEIGHTS` to a
local checkpoint dir or HF id). Here we validate gating, fallback, and the
raw-mask → segmentation-artifact plumbing with an injected fake model.
"""
from __future__ import annotations

import os
from typing import Any

from ..context import TwinPipelineContext
from ..stage import StageError, StageResult
from .base import Availability, ModelStage, torch_device

WEIGHTS_ENV = "BIREFNET_WEIGHTS"


class BiRefNetStage(ModelStage):
    name = "segmenting"
    backend = "birefnet"

    # A GPU is strongly preferred; CPU inference is allowed but flagged.
    def availability(self) -> Availability:
        ok, info = torch_device(self.device)
        if not ok:
            return Availability(False, info)
        weights = self.weights or os.environ.get(WEIGHTS_ENV)
        if not weights:
            return Availability(False, f"weights unset (${WEIGHTS_ENV})")
        # A bare HF id (no slash-path on disk) is resolved by transformers at load.
        if os.path.sep in weights and not os.path.exists(weights):
            return Availability(False, f"weights path not found: {weights}")
        self.device, self.weights = info, weights
        return Availability(True)

    def load_model(self) -> Any:
        import torch  # noqa: F401 — ensures the stack is importable before we commit
        from transformers import AutoModelForImageSegmentation

        model = AutoModelForImageSegmentation.from_pretrained(self.weights, trust_remote_code=True)
        model.to(self.device).eval()
        return model

    def infer(self, model: Any, ctx: TwinPipelineContext) -> Any:
        import torch

        image = _load_primary_image(ctx)  # PIL.Image from the job's imageRefs
        tensor = _preprocess(image).to(self.device)
        try:
            with torch.no_grad():
                logits = model(tensor)
            preds = logits[-1] if isinstance(logits, (list, tuple)) else logits
            return preds.sigmoid().squeeze().float().cpu()
        except Exception as exc:  # transient CUDA/OOM ⇒ retryable via the runner
            raise StageError(f"birefnet inference failed: {exc}") from exc

    def to_result(self, raw: Any, ctx: TwinPipelineContext) -> StageResult:
        # `raw` is a HxW mask in [0,1]. Coverage (foreground fraction) is a cheap,
        # honest confidence proxy: a plausible human silhouette occupies a healthy
        # slice of the frame; near-empty or near-full masks are suspect.
        coverage = float(raw.mean())
        confidence = _coverage_confidence(coverage)
        twin_id = ctx.job.get("twinId", "unknown")
        # TODO(gpu): persist the mask PNG to storage via a ctx-provided client;
        # for now the ref is deterministic and the bytes live only on the GPU host.
        mask_ref = f"birefnet://segmentation/{twin_id}.png"
        return StageResult.ok(
            confidence=confidence,
            outputs={"segmentationRef": mask_ref, "foregroundCoverage": round(coverage, 4)},
            note=f"coverage={coverage:.3f}",
        )


def _coverage_confidence(coverage: float) -> float:
    """Map foreground fraction → [0.5, 0.99], peaking around a natural silhouette."""
    if coverage <= 0.02 or coverage >= 0.98:
        return 0.5  # empty or whole-frame mask — untrustworthy
    # Triangular peak at ~0.45 coverage.
    peak = 1.0 - abs(coverage - 0.45) / 0.45
    return round(0.6 + 0.39 * max(0.0, min(1.0, peak)), 4)


def _load_primary_image(ctx: TwinPipelineContext) -> Any:
    """Load the first source image referenced by the job (front view preferred).

    Production wires an R2 client to fetch bytes by `storageKey`; a local path is
    supported for GPU-box smoke tests. Raises StageError when no image is present
    so the runner records it rather than crashing.
    """
    from PIL import Image

    refs = ctx.job.get("imageRefs") or []
    if not refs:
        raise StageError("no imageRefs to segment", retryable=False)
    front = next((r for r in refs if r.get("view") == "front"), refs[0])
    path = front.get("localPath") or front.get("storageKey")
    if not path or not os.path.exists(path):
        raise StageError(f"image not fetchable: {path!r}", retryable=False)
    return Image.open(path).convert("RGB")


def _preprocess(image: Any) -> Any:
    """Standard BiRefNet preprocessing: resize to 1024² + ImageNet normalisation."""
    import torch
    from torchvision import transforms

    tf = transforms.Compose(
        [
            transforms.Resize((1024, 1024)),
            transforms.ToTensor(),
            transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ]
    )
    return tf(image).unsqueeze(0)
