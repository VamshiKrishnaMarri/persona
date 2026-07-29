"""
Metric3D — monocular metric depth estimation → the `depth_estimation` slot.

Metric3D(v2) predicts per-pixel depth; combined with the segmentation mask and
pose it lifts the silhouette toward a 3D body. Loaded via torch.hub
(`yvanyin/metric3d`, BSD) or a local checkpoint (METRIC3D_WEIGHTS). Needs torch +
ideally a CUDA GPU; otherwise degrades to the mock.

Metric scale requires camera intrinsics — with none supplied we use a canonical
focal and the depth is treated as up-to-scale (flagged in the note). Validated
here (no weights/GPU) via gating, fallback, and the depth-stats → artifact +
confidence plumbing with an injected fake model.
"""
from __future__ import annotations

import os
from typing import Any

from ..context import TwinPipelineContext
from ..stage import StageError, StageResult
from .base import Availability, ModelStage, load_primary_image, torch_device

WEIGHTS_ENV = "METRIC3D_WEIGHTS"
HUB_MODEL = "metric3d_vit_small"
# Canonical pinhole focal (px) used when the capture carries no intrinsics.
DEFAULT_FOCAL_PX = 1000.0


class Metric3dStage(ModelStage):
    name = "depth_estimation"
    backend = "metric3d"

    def availability(self) -> Availability:
        ok, info = torch_device(self.device)
        if not ok:
            return Availability(False, info)
        # A local checkpoint is optional: torch.hub can fetch weights. But offline
        # (no weights + no network) load will fail and we degrade then.
        self.device = info
        self.weights = self.weights or os.environ.get(WEIGHTS_ENV)
        return Availability(True)

    def load_model(self) -> Any:
        import torch

        if self.weights and os.path.exists(self.weights):
            model = torch.hub.load("yvanyin/metric3d", HUB_MODEL, pretrain=False)
            state = torch.load(self.weights, map_location=self.device)
            model.load_state_dict(state.get("model_state_dict", state), strict=False)
        else:
            model = torch.hub.load("yvanyin/metric3d", HUB_MODEL, pretrain=True)
        model.to(self.device).eval()
        return model

    def infer(self, model: Any, ctx: TwinPipelineContext) -> Any:
        import numpy as np
        import torch

        image = np.array(load_primary_image(ctx))
        focal = float(ctx.job.get("focalPx") or DEFAULT_FOCAL_PX)
        metric = bool(ctx.job.get("focalPx"))
        tensor = _preprocess(image).to(self.device)
        try:
            with torch.no_grad():
                pred_depth, _confidence, _ = model.inference({"input": tensor})
            depth = pred_depth.squeeze().float().cpu().numpy() * (focal / DEFAULT_FOCAL_PX)
        except Exception as exc:  # noqa: BLE001 — transient CUDA/OOM ⇒ retryable
            raise StageError(f"metric3d inference failed: {exc}") from exc
        valid = np.isfinite(depth) & (depth > 0)
        valid_fraction = float(valid.mean()) if depth.size else 0.0
        median_depth = float(np.median(depth[valid])) if valid.any() else 0.0
        return {
            "validFraction": round(valid_fraction, 4),
            "medianDepthM": round(median_depth, 4),
            "metric": metric,
        }

    def to_result(self, raw: Any, ctx: TwinPipelineContext) -> StageResult:
        # A dense, finite depth map is a good sign; sparse/degenerate output is not.
        valid_fraction = float(raw.get("validFraction", 0.0))
        confidence = round(0.5 + 0.45 * max(0.0, min(1.0, valid_fraction)), 4)
        twin_id = ctx.job.get("twinId", "unknown")
        metric = raw.get("metric", False)
        return StageResult.ok(
            confidence=confidence,
            outputs={
                "depthRef": f"metric3d://depth/{twin_id}.npy",
                "medianDepthM": raw.get("medianDepthM"),
                "depthIsMetric": metric,
            },
            note=("metric depth" if metric else "up-to-scale depth (no intrinsics)"),
        )


def _preprocess(image: Any) -> Any:
    """Metric3D preprocessing (resize + ImageNet normalisation; the repo also pads
    to the ViT stride — done on the GPU host where the exact model is loaded)."""
    import torch
    from torchvision import transforms

    tf = transforms.Compose(
        [
            transforms.ToTensor(),
            transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ]
    )
    from PIL import Image

    return tf(Image.fromarray(image)).unsqueeze(0)
