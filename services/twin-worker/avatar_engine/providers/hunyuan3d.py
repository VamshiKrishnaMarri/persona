"""
Hunyuan3D provider — image → textured 3D mesh (GLB). The default avatar provider.

Tencent Hunyuan3D-2 via the `hy3dgen` package. Needs torch + a CUDA GPU + the
weights; otherwise reports unavailable and the engine degrades. License: Tencent
Community (territorial + MAU conditions) — tracked in MODEL_REGISTRY.md. Weight-backed
runs are validated on Lightning AI (lightning/phase2_avatar_hunyuan3d.py).
"""
from __future__ import annotations

import os

from .._gpu import render_thumbnail, torch_device
from ..provider import Availability, AvatarInput, AvatarProvider, ProviderError, ProviderOutput
from ._base import require_subject_image

MODEL_ENV = "HUNYUAN3D_MODEL"
DEFAULT_MODEL = "tencent/Hunyuan3D-2"


class Hunyuan3DProvider(AvatarProvider):
    name = "hunyuan3d"
    model_version = DEFAULT_MODEL

    def __init__(self) -> None:
        self._pipe = None

    def availability(self) -> Availability:
        ok, info = torch_device()
        if not ok:
            return Availability(False, info)
        if info == "cpu":
            return Availability(False, "hunyuan3d needs a CUDA GPU")
        try:
            import hy3dgen  # noqa: F401
        except Exception as exc:  # noqa: BLE001
            return Availability(False, f"hy3dgen not installed ({type(exc).__name__})")
        self.model_version = os.environ.get(MODEL_ENV, DEFAULT_MODEL)
        return Availability(True)

    def load(self) -> None:
        if self._pipe is not None:
            return
        from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline

        self._pipe = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained(self.model_version)

    def generate(self, avatar_input: AvatarInput, workdir: str) -> ProviderOutput:
        from PIL import Image

        image = Image.open(require_subject_image(avatar_input)).convert("RGB")
        try:
            mesh = self._pipe(image=image)[0]  # shape gen; texture gen is a later stage
        except Exception as exc:  # noqa: BLE001 — transient CUDA/OOM ⇒ ProviderError
            raise ProviderError(f"hunyuan3d inference failed: {exc}") from exc

        glb = os.path.join(workdir, "avatar.glb")
        mesh.export(glb)
        thumb = render_thumbnail(glb, os.path.join(workdir, "thumb.png"))
        warnings = [] if thumb else ["thumbnail unavailable (no offscreen renderer)"]
        return ProviderOutput(
            glb_path=glb,
            thumbnail_path=thumb,
            model_version=self.model_version,
            warnings=warnings,
            metadata={"model": self.model_version},
        )
