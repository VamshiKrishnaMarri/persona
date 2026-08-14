"""
TripoSR provider — fast single-image → 3D mesh (GLB). Stability AI + Tripo.
License: MIT (commercially clean; fast, modest VRAM — good for quick previews).
Needs torch + the `tsr` package + weights; otherwise reports unavailable.
"""
from __future__ import annotations

import os

from .._gpu import render_thumbnail, torch_device
from ..provider import Availability, AvatarInput, AvatarProvider, ProviderError, ProviderOutput
from ._base import require_subject_image

MODEL_ENV = "TRIPOSR_MODEL"
DEFAULT_MODEL = "stabilityai/TripoSR"


class TripoSRProvider(AvatarProvider):
    name = "triposr"
    model_version = DEFAULT_MODEL

    def __init__(self) -> None:
        self._model = None
        self._device = "cpu"

    def availability(self) -> Availability:
        ok, info = torch_device()
        if not ok:
            return Availability(False, info)
        try:
            import tsr  # noqa: F401
        except Exception as exc:  # noqa: BLE001
            return Availability(False, f"tsr (TripoSR) not installed ({type(exc).__name__})")
        self._device = info
        self.model_version = os.environ.get(MODEL_ENV, DEFAULT_MODEL)
        return Availability(True)

    def load(self) -> None:
        if self._model is not None:
            return
        from tsr.system import TSR

        self._model = TSR.from_pretrained(
            self.model_version, config_name="config.yaml", weight_name="model.ckpt"
        )
        self._model.to(self._device)

    def generate(self, avatar_input: AvatarInput, workdir: str) -> ProviderOutput:
        from PIL import Image

        image = Image.open(require_subject_image(avatar_input)).convert("RGB")
        try:
            scene_codes = self._model([image], device=self._device)
            mesh = self._model.extract_mesh(scene_codes, resolution=256)[0]
        except Exception as exc:  # noqa: BLE001
            raise ProviderError(f"triposr inference failed: {exc}") from exc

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
