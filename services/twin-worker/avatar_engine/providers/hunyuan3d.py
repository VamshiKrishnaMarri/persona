"""
Hunyuan3D provider — image → 3D mesh (GLB). Tencent Hunyuan3D-2 / 2.1 via `hy3dgen`
(2.0) or `hy3dshape`/`hy3dpaint` (2.1). License: **Tencent Hunyuan3D Community** —
commercial use allowed BUT excludes the EU/UK/South Korea and requires a separate
license above **1M MAU** (tracked in MODEL_REGISTRY.md).

Shape generation ≈ 6 GB VRAM (2.0); the **texture** pass is a *separate* pipeline
(`Hunyuan3DPaintPipeline`, needs custom CUDA rasterizer + ~16 GB total) and is
opt-in via `options["texture"]`. API verified against the Hunyuan3D-2 minimal_demo.
"""
from __future__ import annotations

import os

from .._gpu import render_thumbnail, torch_device
from ..provider import Availability, AvatarInput, AvatarProvider, ProviderError, ProviderOutput
from ._base import require_subject_image

MODEL_ENV = "HUNYUAN3D_MODEL"
DEFAULT_MODEL = "tencent/Hunyuan3D-2"  # 2.0 (lighter). Set to tencent/Hunyuan3D-2.1 for PBR.


class Hunyuan3DProvider(AvatarProvider):
    name = "hunyuan3d"
    model_version = DEFAULT_MODEL

    def __init__(self) -> None:
        self._shape = None
        self._paint = None

    def _is_v21(self) -> bool:
        return "2.1" in self.model_version

    def availability(self) -> Availability:
        ok, info = torch_device()
        if not ok:
            return Availability(False, info)
        if info == "cpu":
            return Availability(False, "hunyuan3d needs a CUDA GPU")
        self.model_version = os.environ.get(MODEL_ENV, DEFAULT_MODEL)
        module = "hy3dshape" if self._is_v21() else "hy3dgen"
        try:
            __import__(module)
        except Exception as exc:  # noqa: BLE001
            return Availability(False, f"{module} not installed ({type(exc).__name__})")
        return Availability(True)

    def load(self) -> None:
        if self._shape is not None:
            return
        if self._is_v21():
            from hy3dshape.pipelines import Hunyuan3DDiTFlowMatchingPipeline
        else:
            from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline
        self._shape = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained(self.model_version)

    def generate(self, avatar_input: AvatarInput, workdir: str) -> ProviderOutput:
        from PIL import Image

        image = Image.open(require_subject_image(avatar_input)).convert("RGBA")  # RGBA required
        warnings: list[str] = []
        try:
            mesh = self._shape(image=image)[0]  # returns a list of trimesh.Trimesh
            textured = False
            if avatar_input.options.get("texture") and not self._is_v21():
                # Separate texture pipeline (2.0). Heavier (~16 GB) + custom CUDA rasterizer.
                from hy3dgen.texgen import Hunyuan3DPaintPipeline

                if self._paint is None:
                    self._paint = Hunyuan3DPaintPipeline.from_pretrained(self.model_version)
                mesh = self._paint(mesh, image=image)
                textured = True
            elif avatar_input.options.get("texture"):
                warnings.append("texture requested but 2.1 paint pipeline not wired here; shape only")
        except Exception as exc:  # noqa: BLE001 — transient CUDA/OOM ⇒ ProviderError
            raise ProviderError(f"hunyuan3d inference failed: {exc}") from exc

        glb = os.path.join(workdir, "avatar.glb")
        mesh.export(glb)  # trimesh → GLB
        thumb = render_thumbnail(glb, os.path.join(workdir, "thumb.png"))
        if not thumb:
            warnings.append("thumbnail unavailable (no offscreen renderer)")
        return ProviderOutput(
            glb_path=glb,
            thumbnail_path=thumb,
            model_version=self.model_version,
            warnings=warnings,
            metadata={"model": self.model_version, "textured": textured},
        )
