"""
TRELLIS provider — image → 3D (GLB). Microsoft TRELLIS. License: **MIT** (code +
`microsoft/TRELLIS-image-large` weights) — the cleanest generator for commercial use.
Needs torch + CUDA (≥16 GB) + the TRELLIS repo installed via its `setup.sh` (custom
CUDA: flash-attn, spconv, diffoctreerast, kaolin, nvdiffrast); otherwise unavailable.

API verified against github.com/microsoft/TRELLIS example.py.
"""
from __future__ import annotations

import os

from .._gpu import render_thumbnail, torch_device
from ..provider import Availability, AvatarInput, AvatarProvider, ProviderError, ProviderOutput
from ._base import require_subject_image

# TRELLIS reads these at import time (example.py sets them before `import trellis`).
os.environ.setdefault("SPCONV_ALGO", "native")  # skip the spconv autotune at startup

MODEL_ENV = "TRELLIS_MODEL"
DEFAULT_MODEL = "microsoft/TRELLIS-image-large"  # official repo (not JeffreyXiang/*)


class TRELLISProvider(AvatarProvider):
    name = "trellis"
    model_version = DEFAULT_MODEL

    def __init__(self) -> None:
        self._pipe = None

    def availability(self) -> Availability:
        ok, info = torch_device()
        if not ok:
            return Availability(False, info)
        if info == "cpu":
            return Availability(False, "trellis needs a CUDA GPU (≥16 GB)")
        try:
            import trellis  # noqa: F401
        except Exception as exc:  # noqa: BLE001
            return Availability(False, f"trellis not installed ({type(exc).__name__})")
        self.model_version = os.environ.get(MODEL_ENV, DEFAULT_MODEL)
        return Availability(True)

    def load(self) -> None:
        if self._pipe is not None:
            return
        from trellis.pipelines import TrellisImageTo3DPipeline

        self._pipe = TrellisImageTo3DPipeline.from_pretrained(self.model_version)
        self._pipe.cuda()

    def generate(self, avatar_input: AvatarInput, workdir: str) -> ProviderOutput:
        from PIL import Image
        from trellis.utils import postprocessing_utils

        # TRELLIS does its own subject preprocessing; feed a plain RGB image.
        image = Image.open(require_subject_image(avatar_input)).convert("RGB")
        seed = int(avatar_input.options.get("seed", 1))
        try:
            outputs = self._pipe.run(image, seed=seed)  # dict: gaussian / radiance_field / mesh
            glb_mesh = postprocessing_utils.to_glb(
                outputs["gaussian"][0],  # appearance (baked into texture)
                outputs["mesh"][0],  # geometry
                simplify=0.95,
                texture_size=1024,
            )
        except Exception as exc:  # noqa: BLE001 — transient CUDA/OOM ⇒ ProviderError
            raise ProviderError(f"trellis inference failed: {exc}") from exc

        glb = os.path.join(workdir, "avatar.glb")
        glb_mesh.export(glb)
        thumb = render_thumbnail(glb, os.path.join(workdir, "thumb.png"))
        warnings = [] if thumb else ["thumbnail unavailable (no offscreen renderer)"]
        return ProviderOutput(
            glb_path=glb,
            thumbnail_path=thumb,
            model_version=self.model_version,
            warnings=warnings,
            metadata={"model": self.model_version, "seed": seed},
        )
