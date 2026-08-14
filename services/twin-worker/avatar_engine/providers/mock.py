"""
Mock avatar provider — always available, produces a real (placeholder) GLB.

Sizes a box from CanonicalHuman so the engine, viewer, and tests always have a
valid `.glb` without a GPU. The engine degrades to this when a real provider is
unavailable, so non-GPU environments (CI, laptop) still exercise the full flow.
"""
from __future__ import annotations

import os

from .._gpu import render_thumbnail, write_box_glb
from ..provider import Availability, AvatarInput, AvatarProvider, ProviderOutput


def _clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


class MockAvatarProvider(AvatarProvider):
    name = "mock"
    model_version = "mock@1"

    def availability(self) -> Availability:
        return Availability(True)

    def generate(self, avatar_input: AvatarInput, workdir: str) -> ProviderOutput:
        ch = avatar_input.canonical_human or {}
        height_cm = float(ch.get("heightCm") or 170)
        shape = ch.get("bodyShape") or {}
        shoulder_cm = float(shape.get("shoulderWidthCm") or height_cm * 0.245)
        hy = _clamp(height_cm / 100 / 2, 0.6, 1.1)
        hx = _clamp(shoulder_cm / 100 / 2, 0.14, 0.30)
        hz = _clamp(hx * 0.5, 0.06, 0.18)

        glb = write_box_glb(os.path.join(workdir, "avatar.glb"), hx, hy, hz)
        thumb = render_thumbnail(glb, os.path.join(workdir, "thumb.png"))
        warnings = [] if thumb else ["thumbnail unavailable (no offscreen renderer)"]
        return ProviderOutput(
            glb_path=glb,
            preview_path=None,
            thumbnail_path=thumb,
            model_version=self.model_version,
            warnings=warnings,
            metadata={"placeholder": True, "heightCm": height_cm, "shoulderCm": shoulder_cm},
        )
