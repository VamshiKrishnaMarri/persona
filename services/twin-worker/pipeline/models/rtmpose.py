"""
RTMPose — real-time multi-person 2D pose estimation → the `pose_estimation` slot.

RTMPose locates body keypoints; the pose anchors scale/orientation for
reconstruction and drives fit reasoning downstream. Run via `rtmlib` (ONNX
Runtime, Apache-2.0) which auto-fetches the RTMDet+RTMPose ONNX weights on first
use — so no checkpoint env is required, but it needs `rtmlib`/`onnxruntime` (and
ideally a CUDA provider). Absent those, this degrades to the mock.

Output is normalised to the CanonicalPose shape (packages/types): one view with
COCO-17 keypoints `{name, x, y, z, score}` in [0,1]. Validated here (no runtime)
via gating, fallback, and the keypoints → pose-artifact plumbing with a fake model.
"""
from __future__ import annotations

from typing import Any

from ..context import TwinPipelineContext
from ..stage import StageError, StageResult
from .base import Availability, ModelStage, load_primary_image

# COCO-17 keypoint order RTMPose emits.
COCO17 = (
    "nose", "left_eye", "right_eye", "left_ear", "right_ear",
    "left_shoulder", "right_shoulder", "left_elbow", "right_elbow",
    "left_wrist", "right_wrist", "left_hip", "right_hip",
    "left_knee", "right_knee", "left_ankle", "right_ankle",
)


class RtmPoseStage(ModelStage):
    name = "pose_estimation"
    backend = "rtmpose"

    def availability(self) -> Availability:
        try:
            import rtmlib  # noqa: F401
        except Exception as exc:  # noqa: BLE001
            return Availability(False, f"rtmlib unavailable ({type(exc).__name__})")
        try:
            import onnxruntime as ort

            providers = ort.get_available_providers()
            self.device = "cuda" if "CUDAExecutionProvider" in providers else (self.device or "cpu")
        except Exception:  # noqa: BLE001 — onnxruntime present via rtmlib, but probe failed
            self.device = self.device or "cpu"
        return Availability(True)

    def load_model(self) -> Any:
        from rtmlib import Body

        # Whole-body detector + pose; rtmlib caches ONNX weights under ~/.cache.
        return Body(mode="balanced", backend="onnxruntime", device=self.device or "cpu")

    def infer(self, model: Any, ctx: TwinPipelineContext) -> Any:
        import numpy as np

        image = np.array(load_primary_image(ctx))[:, :, ::-1]  # RGB → BGR for rtmlib
        try:
            keypoints, scores = model(image)  # (P,17,2), (P,17)
        except Exception as exc:  # noqa: BLE001 — transient runtime error ⇒ retryable
            raise StageError(f"rtmpose inference failed: {exc}") from exc
        if keypoints is None or len(keypoints) == 0:
            raise StageError("no person detected", retryable=False)
        height, width = image.shape[:2]
        person, person_scores = keypoints[0], scores[0]
        points = [
            {
                "name": COCO17[i] if i < len(COCO17) else f"kp_{i}",
                "x": round(float(x) / width, 4),
                "y": round(float(y) / height, 4),
                "z": None,
                "score": round(float(person_scores[i]), 4),
            }
            for i, (x, y) in enumerate(person)
        ]
        return {"keypoints": points, "meanScore": float(np.mean(person_scores))}

    def to_result(self, raw: Any, ctx: TwinPipelineContext) -> StageResult:
        keypoints = raw["keypoints"]
        mean_score = raw.get("meanScore")
        if mean_score is None:
            scores = [k.get("score", 0.0) for k in keypoints]
            mean_score = sum(scores) / len(scores) if scores else 0.0
        pose = [{"view": "front", "keypoints": keypoints}]
        return StageResult.ok(
            confidence=round(max(0.0, min(1.0, float(mean_score))), 4),
            outputs={"pose": pose, "poseScore": round(float(mean_score), 4)},
            note=f"{len(keypoints)} keypoint(s)",
        )
