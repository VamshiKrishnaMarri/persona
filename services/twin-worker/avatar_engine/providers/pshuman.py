"""
PSHuman provider — single image → textured 3D **human** mesh (CVPR 2025). Unlike the
general image-to-3D models, PSHuman is human-specific (multiview diffusion + ECON-style
remeshing), so it is the OSS option for a real *person* avatar.

License: code **MIT**, weights `pengHTYX/PSHuman_Unclip_768_6views` **CC-BY-4.0**
(commercial OK w/ attribution) — but the runtime pulls in **SMPL-X** assets whose
license is separate/non-commercial; clear that before commercial use.

Reality (from the repo README): it is a **CLI two-stage pipeline** (no Python class
entrypoint), needs **>40 GB VRAM** (A100/A6000 class — will NOT run on a 24 GB card),
outputs a per-vertex-colored **OBJ** (un-rigged). This provider shells out to the
repo's `inference.py`, then converts the result OBJ → GLB. Free hosted test:
the `fffiloni/PSHuman` HF Space (ZeroGPU).

Setup: clone github.com/pengHTYX/PSHuman, install its (brittle) CUDA stack, download
SMPL-X, and set `PSHUMAN_REPO=/path/to/PSHuman`.
"""
from __future__ import annotations

import glob
import os
import subprocess
import sys

from .._gpu import render_thumbnail, torch_device
from ..provider import Availability, AvatarInput, AvatarProvider, ProviderError, ProviderOutput
from ._base import require_subject_image

REPO_ENV = "PSHUMAN_REPO"
CONFIG_ENV = "PSHUMAN_CONFIG"
DEFAULT_CONFIG = "configs/inference-768-6view.yaml"
DEFAULT_WEIGHTS = "pengHTYX/PSHuman_Unclip_768_6views"
MIN_VRAM_GB = 40  # README: "requires over 40GB of VRAM"


class PSHumanProvider(AvatarProvider):
    name = "pshuman"
    model_version = DEFAULT_WEIGHTS

    def availability(self) -> Availability:
        ok, info = torch_device()
        if not ok:
            return Availability(False, info)
        if info == "cpu":
            return Availability(False, "pshuman needs a CUDA GPU (>40 GB VRAM)")
        repo = os.environ.get(REPO_ENV)
        if not repo or not os.path.isfile(os.path.join(repo, "inference.py")):
            return Availability(False, f"repo not found (${REPO_ENV}/inference.py)")
        return Availability(True)

    def generate(self, avatar_input: AvatarInput, workdir: str) -> ProviderOutput:
        import rembg
        from PIL import Image

        repo = os.environ[REPO_ENV]
        config = os.environ.get(CONFIG_ENV, DEFAULT_CONFIG)
        warnings: list[str] = self._vram_warning()

        # PSHuman input: an RGBA PNG (background removed) in a data dir named by "case".
        data_dir = os.path.join(workdir, "input")
        os.makedirs(data_dir, exist_ok=True)
        case = "subject"
        rgba = rembg.remove(Image.open(require_subject_image(avatar_input)).convert("RGB"))
        rgba.save(os.path.join(data_dir, f"{case}.png"))

        cmd = [
            sys.executable, "inference.py",
            "--config", config,
            f"pretrained_model_name_or_path={DEFAULT_WEIGHTS}",
            "with_smpl=false",
            f"validation_dataset.root_dir={data_dir}",
            "seed=600", "num_views=7", "save_mode=rgb",
        ]
        try:
            subprocess.run(cmd, cwd=repo, check=True, capture_output=True, text=True, timeout=1800)
        except subprocess.CalledProcessError as exc:
            raise ProviderError(f"pshuman inference failed: {exc.stderr[-800:] if exc.stderr else exc}")
        except subprocess.TimeoutExpired as exc:
            raise ProviderError(f"pshuman timed out: {exc}")

        obj = self._find_result_obj(repo, workdir, case)
        if obj is None:
            raise ProviderError("pshuman produced no result OBJ (check config output dir)")

        # PSHuman emits an OBJ; convert to our GLB standard via trimesh.
        import trimesh

        glb = os.path.join(workdir, "avatar.glb")
        trimesh.load(obj, process=False).export(glb)
        thumb = render_thumbnail(glb, os.path.join(workdir, "thumb.png"))
        if not thumb:
            warnings.append("thumbnail unavailable (no offscreen renderer)")
        return ProviderOutput(
            glb_path=glb,
            thumbnail_path=thumb,
            model_version=self.model_version,
            warnings=warnings,
            metadata={"model": self.model_version, "source_obj": obj, "human_specific": True},
        )

    @staticmethod
    def _vram_warning() -> list[str]:
        try:
            import torch

            gb = torch.cuda.get_device_properties(0).total_memory / 1e9
            if gb < MIN_VRAM_GB:
                return [f"GPU has {gb:.0f} GB; PSHuman needs >{MIN_VRAM_GB} GB — expect OOM"]
        except Exception:  # noqa: BLE001
            pass
        return []

    @staticmethod
    def _find_result_obj(repo: str, workdir: str, case: str) -> str | None:
        # Output path is config-defined; glob the likely result files, newest first.
        patterns = [f"**/result_clr_scale*_{case}.obj", f"**/{case}*final.obj", f"**/{case}*.obj"]
        roots = [workdir, os.environ.get("PSHUMAN_OUTPUT", ""), os.path.join(repo, "out"), repo]
        found: list[str] = []
        for root in filter(None, roots):
            for pat in patterns:
                found += glob.glob(os.path.join(root, pat), recursive=True)
        return max(found, key=os.path.getmtime) if found else None
