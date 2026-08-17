"""
TripoSR provider — fast single-image → 3D mesh (GLB). Stability AI + Tripo.
License: **MIT** (code + `stabilityai/TripoSR` weights) — the cleanest + fastest
(~6 GB VRAM, sub-second reconstruction on A100). Needs torch + the TripoSR repo
(the `tsr` module — clone + `pip install -r requirements.txt`, it is NOT a pip
package) + rembg; otherwise unavailable.

API verified against github.com/VAST-AI-Research/TripoSR run.py.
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
        self._rembg = None
        self._device = "cpu"

    def availability(self) -> Availability:
        ok, info = torch_device()
        if not ok:
            return Availability(False, info)
        try:
            import tsr  # noqa: F401  (repo module, not a pip package)
        except Exception as exc:  # noqa: BLE001
            return Availability(False, f"tsr (TripoSR) repo not importable ({type(exc).__name__})")
        self._device = info
        self.model_version = os.environ.get(MODEL_ENV, DEFAULT_MODEL)
        return Availability(True)

    def load(self) -> None:
        if self._model is not None:
            return
        import rembg
        from tsr.system import TSR

        self._model = TSR.from_pretrained(
            self.model_version, config_name="config.yaml", weight_name="model.ckpt"
        )
        self._model.renderer.set_chunk_size(8192)  # cap renderer memory
        self._model.to(self._device)
        self._rembg = rembg.new_session()

    def generate(self, avatar_input: AvatarInput, workdir: str) -> ProviderOutput:
        import numpy as np
        from PIL import Image
        from tsr.utils import remove_background, resize_foreground

        # TripoSR preprocessing: remove background, fit foreground, composite on grey.
        image = remove_background(Image.open(require_subject_image(avatar_input)), self._rembg)
        image = resize_foreground(image, float(avatar_input.options.get("foreground_ratio", 0.85)))
        arr = np.array(image).astype(np.float32) / 255.0
        arr = arr[:, :, :3] * arr[:, :, 3:4] + (1 - arr[:, :, 3:4]) * 0.5
        image = Image.fromarray((arr * 255.0).astype(np.uint8))

        try:
            scene_codes = self._model([image], device=self._device)
            # extract_mesh(scene_codes, has_vertex_color, resolution=mc_grid)
            mesh = self._model.extract_mesh(scene_codes, True, resolution=256)[0]
        except Exception as exc:  # noqa: BLE001
            raise ProviderError(f"triposr inference failed: {exc}") from exc

        glb = os.path.join(workdir, "avatar.glb")
        mesh.export(glb)  # trimesh emits GLB from the extension
        thumb = render_thumbnail(glb, os.path.join(workdir, "thumb.png"))
        warnings = [] if thumb else ["thumbnail unavailable (no offscreen renderer)"]
        return ProviderOutput(
            glb_path=glb,
            thumbnail_path=thumb,
            model_version=self.model_version,
            warnings=warnings,
            metadata={"model": self.model_version},
        )
