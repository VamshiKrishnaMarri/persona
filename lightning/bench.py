"""
Append REAL Lightning AI benchmark results into BENCHMARK_RESULTS.md.

This ONLY writes numbers you pass in from an actual run — no fabrication. Rows are
appended below the section markers (append-only history). Use from the notebooks
after a real generation: objective fields (runtime, VRAM) come from the engine;
subjective scores (identity, quality) are your judgement against the eval photo.
"""
from __future__ import annotations

import os

# License strings kept in one place so rows stay consistent (mirror MODEL_REGISTRY.md).
LICENSES: dict[str, str] = {
    "insightface": "non-commercial research (weights)",
    "birefnet": "MIT",
    "schp": "MIT",
    "rtmpose": "Apache-2.0",
    "hunyuan3d": "Tencent Community (territorial + MAU)",
    "instantmesh": "Apache-2.0 (code)",
    "trellis": "MIT",
    "triposr": "MIT",
}


def _doc(repo: str) -> str:
    return os.path.join(repo, "BENCHMARK_RESULTS.md")


def _insert_after_marker(path: str, marker: str, row: str) -> None:
    with open(path, encoding="utf-8") as f:
        lines = f.readlines()
    for i, line in enumerate(lines):
        if marker in line:
            lines.insert(i + 1, row + "\n")
            break
    else:
        raise ValueError(f"marker {marker!r} not found in {path}")
    with open(path, "w", encoding="utf-8") as f:
        f.writelines(lines)


def record_avatar(
    *, repo: str, date: str, provider: str, model_version: str, gpu: str,
    runtime_s, vram_gb, identity, quality, notes: str = "-", license: str | None = None,
) -> str:
    lic = license or LICENSES.get(provider.lower(), "?")
    row = (f"| {date} | {model_version} | {gpu} | {runtime_s} | {vram_gb} | "
           f"{identity} | {quality} | {lic} | {notes} |")
    _insert_after_marker(_doc(repo), "<!-- avatar-rows -->", row)
    return row


def record_perception(
    *, repo: str, date: str, model: str, gpu: str,
    runtime_s, vram_gb, quality, notes: str = "-", license: str | None = None,
) -> str:
    lic = license or LICENSES.get(model.lower(), "?")
    row = f"| {date} | {model} | {gpu} | {runtime_s} | {vram_gb} | {quality} | {lic} | {notes} |"
    _insert_after_marker(_doc(repo), "<!-- perception-rows -->", row)
    return row


def save_artifacts(
    *, root: str, provider: str, glb_path: str, result_dict: dict,
    preview_src: str | None = None, scores: dict | None = None, date: str | None = None,
) -> str:
    """Save one provider's outputs into the side-by-side comparison dataset:

        <root>/<provider>/{avatar.glb, preview.png, benchmark.json}

    Stdlib only. `result_dict` is `AvatarResult.as_dict()`; `preview_src` is a
    preview/thumbnail already rendered (copied if present). Returns the directory.
    """
    import json
    import os
    import shutil

    out = os.path.join(root, provider)
    os.makedirs(out, exist_ok=True)
    shutil.copyfile(glb_path, os.path.join(out, "avatar.glb"))
    if preview_src and os.path.exists(preview_src):
        shutil.copyfile(preview_src, os.path.join(out, "preview.png"))
    payload = {**result_dict, "provider": provider, "date": date, **(scores or {})}
    with open(os.path.join(out, "benchmark.json"), "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)
    return out
