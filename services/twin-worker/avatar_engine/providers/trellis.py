"""
TRELLIS provider — image → 3D (GLB). Microsoft TRELLIS. License: MIT (the cleanest
of the generators for commercial use — the natural switch if Hunyuan3D's license
bites at scale). Needs torch + CUDA + weights; otherwise reports unavailable.
"""
from __future__ import annotations

import os

from .._gpu import render_thumbnail, torch_device
from ..provider import Availability, AvatarInput, AvatarProvider, ProviderError, ProviderOutput
from ._base import require_subject_image

MODEL_ENV = "TRELLIS_MODEL"
DEFAULT_MODEL = "JeffreyXiang/TRELLIS-image-large"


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
            return Availability(False, "trellis needs a CUDA GPU")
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

        image = Image.open(require_subject_image(avatar_input)).convert("RGB")
        try:
            outputs = self._pipe.run(image)
            glb_mesh = postprocessing_utils.to_glb(outputs["gaussian"][0], outputs["mesh"][0])
        except Exception as exc:  # noqa: BLE001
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
            metadata={"model": self.model_version},
        )
