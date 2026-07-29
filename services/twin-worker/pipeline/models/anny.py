"""
Anny — parametric human body fit → the `body_reconstruction` slot.

Anny (NAVER, Apache-2.0) fits a rigged parametric body to the perception outputs
(segmentation + parsing + pose + depth) and the known height/weight. Per ADR-011
the CanonicalHuman stays the source of truth: this stage folds Anny's refined
measurements back into the human AND emits a provider-agnostic `CanonicalBody`
artifact (shapeParams, meshRef, rig) for the downstream avatar/GLB — it never
lets a body-model output leak to feature modules.

Anny is Blender-based (`bpy`), so availability needs a Blender runtime + Anny
assets (ANNY_ASSETS); otherwise this degrades to the mock BodyReconstructionStage
(which builds the CanonicalHuman from height alone). Validated here (no Blender)
via gating, fallback, and the fit → human-enrichment + CanonicalBody plumbing
with an injected fake model.
"""
from __future__ import annotations

import os
from typing import Any

from ..canonical import build_canonical_human
from ..context import TwinPipelineContext
from ..stage import StageResult
from .base import Availability, ModelStage

ASSETS_ENV = "ANNY_ASSETS"


class AnnyBodyStage(ModelStage):
    name = "body_reconstruction"
    backend = "anny"

    def availability(self) -> Availability:
        try:
            import bpy  # noqa: F401 — Blender Python
        except Exception as exc:  # noqa: BLE001
            return Availability(False, f"bpy/Blender unavailable ({type(exc).__name__})")
        assets = self.weights or os.environ.get(ASSETS_ENV)
        if not assets or not os.path.exists(assets):
            return Availability(False, f"assets not found (${ASSETS_ENV})")
        self.weights = assets
        return Availability(True)

    def load_model(self) -> Any:
        import bpy  # noqa: F401

        # Load the Anny base body + rig from the assets dir; returns a fit handle.
        from anny import AnnyBody  # type: ignore[import-not-found]  # NAVER Anny

        return AnnyBody.load(self.weights)

    def infer(self, model: Any, ctx: TwinPipelineContext) -> Any:
        # Fit the parametric body to everything perception produced + the priors.
        fit = model.fit(
            height_cm=ctx.job.get("heightCm"),
            weight_kg=ctx.job.get("weightKg"),
            pose=ctx.get_artifact("pose"),
            depth_ref=ctx.get_artifact("depthRef"),
            segmentation_ref=ctx.get_artifact("segmentationRef"),
            parsing=ctx.get_artifact("parsing"),
        )
        twin_id = ctx.job.get("twinId", "unknown")
        return {
            "shapeParams": fit.shape_params,
            "refinedMeasurements": fit.refined_measurements,  # {site: {valueCm, confidence}}
            "rig": fit.rig,  # {skeleton, boneCount, blendshapeCount}
            "meshRef": f"anny://body/{twin_id}.glb",
            "modelVersion": fit.model_version,
            "confidence": float(fit.confidence),
        }

    def to_result(self, raw: Any, ctx: TwinPipelineContext) -> StageResult:
        confidence = round(max(0.0, min(1.0, float(raw.get("confidence", 0.7)))), 4)
        refined = raw.get("refinedMeasurements") or {}

        # Source of truth: start from the canonical human, fold in Anny's refined
        # measurements, and record which body model produced it.
        human = build_canonical_human(
            ctx.job,
            segmentation_ref=ctx.get_artifact("segmentationRef"),
            pose=ctx.get_artifact("pose"),
            confidence=confidence,
        )
        human["estimatedMeasurements"] = {**human["estimatedMeasurements"], **refined}
        human["metadata"]["bodyModelProvider"] = "anny"
        ctx.human = human

        # Provider-agnostic body output (CanonicalBody shape) for the avatar/GLB.
        body = {
            "provider": "anny",
            "modelVersion": raw.get("modelVersion", "anny@1"),
            "meshFormat": "glb",
            "meshRef": raw.get("meshRef"),
            "shapeParams": raw.get("shapeParams") or {},
            "refinedMeasurements": refined,
            "rig": raw.get("rig") or {"skeleton": "anny", "boneCount": 52, "blendshapeCount": 0},
            "metadata": {},
        }
        return StageResult.ok(
            confidence=confidence,
            outputs={"body": body},
            note=f"anny fit ({len(refined)} refined measurement(s))",
        )
