"""
SCHP — Self-Correction Human Parsing → the `human_parsing` slot.

SCHP labels each pixel with a body-part / garment region (e.g. LIP's 20 classes:
head, torso, arms, legs, upper/lower clothes, …). The parsing map tells later
stages (and downstream sizing/try-on) which regions are which. From
`GoGoDuck912/Self-Correction-Human-Parsing` (MIT); it is NOT a Hugging Face
model, so the repo must be importable and a checkpoint provided (SCHP_WEIGHTS).
Real inference needs torch + GPU; otherwise this degrades to the mock.

Validated here (no weights/GPU): gating, fallback, and the parsing → artifact +
confidence plumbing via an injected fake model.
"""
from __future__ import annotations

import os
from typing import Any

from ..context import TwinPipelineContext
from ..stage import StageError, StageResult
from .base import Availability, ModelStage, load_primary_image, torch_device

WEIGHTS_ENV = "SCHP_WEIGHTS"
INPUT_SIZE = (473, 473)  # LIP default

# The body-part labels later stages expect to see on a full-body capture.
EXPECTED_PARTS = ("head", "torso", "left_arm", "right_arm", "left_leg", "right_leg")


class SchpStage(ModelStage):
    name = "human_parsing"
    backend = "schp"

    def availability(self) -> Availability:
        ok, info = torch_device(self.device)
        if not ok:
            return Availability(False, info)
        weights = self.weights or os.environ.get(WEIGHTS_ENV)
        if not weights:
            return Availability(False, f"weights unset (${WEIGHTS_ENV})")
        if not os.path.exists(weights):
            return Availability(False, f"weights path not found: {weights}")
        self.device, self.weights = info, weights
        return Availability(True)

    def load_model(self) -> Any:
        import torch

        # SCHP is a standalone repo (not transformers): its `networks` module must
        # be importable. We load the ResNet-101 parsing net + checkpoint weights.
        from networks import init_model  # type: ignore[import-not-found]  # SCHP repo

        model = init_model("resnet101", num_classes=20, pretrained=None)
        state = torch.load(self.weights, map_location=self.device)
        model.load_state_dict(state["state_dict"] if "state_dict" in state else state)
        model.to(self.device).eval()
        return model

    def infer(self, model: Any, ctx: TwinPipelineContext) -> Any:
        import torch
        import torch.nn.functional as F

        image = load_primary_image(ctx)
        tensor = _preprocess(image).to(self.device)
        try:
            with torch.no_grad():
                logits = model(tensor)
                logits = logits[0] if isinstance(logits, (list, tuple)) else logits
                probs = F.softmax(logits, dim=1)
                conf, labels = probs.max(dim=1)  # per-pixel best class + prob
            present = sorted({int(v) for v in labels.unique().cpu().tolist()})
            return {"labelIds": present, "meanProb": float(conf.mean().cpu())}
        except Exception as exc:  # transient CUDA/OOM ⇒ retryable
            raise StageError(f"schp inference failed: {exc}") from exc

    def to_result(self, raw: Any, ctx: TwinPipelineContext) -> StageResult:
        # `raw`: {"labelIds": [...], "meanProb": float} in real mode, or a
        # {"labels": [...]} shape from a fake/mock. Confidence prefers the model's
        # own mean probability; otherwise it's the fraction of expected parts seen.
        labels = raw.get("labels") or [f"class_{i}" for i in raw.get("labelIds", [])]
        mean_prob = raw.get("meanProb")
        if mean_prob is not None:
            confidence = round(max(0.0, min(1.0, float(mean_prob))), 4)
        else:
            seen = sum(1 for p in EXPECTED_PARTS if p in labels)
            confidence = round(seen / len(EXPECTED_PARTS), 4)
        twin_id = ctx.job.get("twinId", "unknown")
        return StageResult.ok(
            confidence=confidence,
            outputs={
                "parsing": {"labels": labels},
                "parsingRef": f"schp://parsing/{twin_id}.png",
            },
            note=f"{len(labels)} region(s)",
        )


def _preprocess(image: Any) -> Any:
    """SCHP preprocessing: resize to 473² + ImageNet normalisation."""
    from torchvision import transforms

    tf = transforms.Compose(
        [
            transforms.Resize(INPUT_SIZE),
            transforms.ToTensor(),
            transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ]
    )
    return tf(image).unsqueeze(0)
