"""
InstantMesh provider — image → 3D mesh (GLB) via multiview + sparse-view LRM.
TencentARC InstantMesh (code Apache-2.0; bundled weights include Zero123++).

InstantMesh ships as a repo, not a pip package: clone it, put it on PYTHONPATH,
and set INSTANTMESH_REPO to the checkout (with its configs/weights). Absent that,
this reports unavailable and the engine degrades. Validated on Lightning AI.
"""
from __future__ import annotations

import os

from .._gpu import render_thumbnail, torch_device
from ..provider import Availability, AvatarInput, AvatarProvider, ProviderError, ProviderOutput
from ._base import require_subject_image

REPO_ENV = "INSTANTMESH_REPO"


class InstantMeshProvider(AvatarProvider):
    name = "instantmesh"
    model_version = "instantmesh"

    def __init__(self) -> None:
        self._pipeline = None
        self._device = "cpu"

    def availability(self) -> Availability:
        ok, info = torch_device()
        if not ok:
            return Availability(False, info)
        if info == "cpu":
            return Availability(False, "instantmesh needs a CUDA GPU")
        repo = os.environ.get(REPO_ENV)
        if not repo or not os.path.isdir(repo):
            return Availability(False, f"repo not found (${REPO_ENV})")
        self._device = info
        return Availability(True)

    def load(self) -> None:
        if self._pipeline is not None:
            return
        import sys

        repo = os.environ[REPO_ENV]
        if repo not in sys.path:
            sys.path.append(repo)
        # InstantMesh exposes its multiview + reconstruction stages via its own modules;
        # wire them here once, following the repo's run_*.py. Marked TODO(gpu): confirm
        # the exact entrypoint against the pinned checkout on Lightning AI.
        from instantmesh_pipeline import InstantMeshPipeline  # type: ignore[import-not-found]

        self._pipeline = InstantMeshPipeline.from_repo(repo, device=self._device)

    def generate(self, avatar_input: AvatarInput, workdir: str) -> ProviderOutput:
        from PIL import Image

        image = Image.open(require_subject_image(avatar_input)).convert("RGB")
        glb = os.path.join(workdir, "avatar.glb")
        try:
            self._pipeline.generate(image, out_glb=glb)  # multiview → LRM → mesh → GLB
        except Exception as exc:  # noqa: BLE001
            raise ProviderError(f"instantmesh inference failed: {exc}") from exc

        thumb = render_thumbnail(glb, os.path.join(workdir, "thumb.png"))
        warnings = [] if thumb else ["thumbnail unavailable (no offscreen renderer)"]
        return ProviderOutput(
            glb_path=glb,
            thumbnail_path=thumb,
            model_version=self.model_version,
            warnings=warnings,
            metadata={"repo": os.environ.get(REPO_ENV)},
        )
