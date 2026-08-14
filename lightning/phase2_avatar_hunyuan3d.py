# %% [markdown]
# # Phase 2 — Avatar Engine (Lightning AI)
#
# Drives the **Avatar Engine** (not Hunyuan3D directly) to turn a validated
# `CanonicalHuman` + subject image into a **GLB avatar**, and records the benchmark.
#
#     CanonicalHuman + subject image → AvatarEngine[provider] → GLB (+ preview/thumbnail)
#
# The engine picks the provider from `AVATAR_PROVIDER` (default `hunyuan3d`); the app
# never depends on any single model. Run each provider in turn (hunyuan3d, trellis,
# triposr, instantmesh) and append every run to `BENCHMARK_RESULTS.md`.
#
# **Notes**
# - Install only the provider you're validating (they're heavy); see per-provider deps.
# - Provider code follows each library's public API but is unverified until run here —
#   expect to pin versions / adjust entrypoints on first execution.

# %%
# --- Setup (install ONLY the provider under test) ------------------------------------
# Hunyuan3D:  !pip install -q hy3dgen torch trimesh pillow
# TRELLIS:    !pip install -q git+https://github.com/microsoft/TRELLIS ...   # see repo
# TripoSR:    !pip install -q git+https://github.com/VAST-AI-Research/TripoSR trimesh pillow
# InstantMesh: clone the repo, set INSTANTMESH_REPO=/path/to/InstantMesh
# Thumbnails (optional): !pip install -q trimesh pyglet

# %%
import json
import os
import sys

# Make the avatar_engine package importable from the repo checkout on the Studio.
REPO = os.environ.get("PERSONA_REPO", "/teamspace/studios/this_studio/persona")
sys.path.append(os.path.join(REPO, "services", "twin-worker"))

from avatar_engine import AvatarInput, build_engine  # noqa: E402

PROVIDER = os.environ.get("AVATAR_PROVIDER", "hunyuan3d")  # hunyuan3d | trellis | triposr | instantmesh
SUBJECT = os.environ.get("SUBJECT", "sample_front.jpg")    # the consented subject photo
CANONICAL = os.environ.get("CANONICAL", "phase1_out/canonical_human.json")  # from Phase 1
OUT = os.environ.get("OUT", "./phase2_out")

canonical_human = json.load(open(CANONICAL)) if os.path.exists(CANONICAL) else {"heightCm": 178}
os.environ.setdefault("AVATAR_ALLOW_MOCK", "0")  # on the GPU box we want the REAL provider, not mock

engine = build_engine(output_root=OUT)
print("providers:", engine.list_providers())
print("availability:", engine.availability())  # confirm PROVIDER is True before generating

# %%
# --- Generate via the engine ---------------------------------------------------------
result = engine.generate(
    AvatarInput(canonical_human=canonical_human, subject_image_path=SUBJECT),
    provider=PROVIDER,
)
print(json.dumps(result.as_dict(), indent=2))
print(f"\nGLB → {result.glb_path}")
print(f"provider={result.provider_name}  version={result.model_version}")
print(f"time={result.generation_time_s}s  peak_gpu={result.gpu_memory_gb} GB")
if result.warnings:
    print("warnings:", result.warnings)

# %%
# --- Record the benchmark (REAL numbers only) ----------------------------------------
# Score the GLB against AVATAR_EVALUATION.md (open it in the Phase-3 R3F viewer first —
# does it look like the person?). runtime/VRAM are measured by the engine; identity +
# quality are your 1-5 judgement. Set the env vars, then this appends a real row.
import bench  # lightning/bench.py

GPU = os.environ.get("GPU_TYPE", "A100-40GB")
DATE = os.environ.get("DATE", "YYYY-MM-DD")
IDENTITY = os.environ.get("IDENTITY_SCORE", "TBD")  # 1-5 vs the photo (criterion 1)
QUALITY = os.environ.get("QUALITY_SCORE", "TBD")    # 1-5 overall render (criteria 2-8)
notes = "; ".join(result.warnings) or "-"

if "TBD" not in (IDENTITY, QUALITY):
    row = bench.record_avatar(
        repo=REPO, date=DATE, provider=result.provider_name, model_version=result.model_version,
        gpu=GPU, runtime_s=result.generation_time_s, vram_gb=result.gpu_memory_gb,
        identity=IDENTITY, quality=QUALITY, notes=notes,
    )
    print("appended to BENCHMARK_RESULTS.md:\n" + row)
else:
    print("Set IDENTITY_SCORE + QUALITY_SCORE (after judging in the viewer) to append a row.")
    print(f"measured: time={result.generation_time_s}s  vram={result.gpu_memory_gb}GB  "
          f"artifacts: {result.glb_path}")

# %%
# --- Save into the side-by-side comparison dataset -----------------------------------
#   validation-results/<provider>/{avatar.glb, preview.png, benchmark.json}
preview_src = result.preview_path or result.thumbnail_path
if not preview_src:  # render one from the GLB (GPU box usually has an offscreen renderer)
    from avatar_engine._gpu import render_thumbnail

    preview_src = render_thumbnail(result.glb_path, os.path.join(OUT, f"{PROVIDER}_preview.png"), size=512)

saved = bench.save_artifacts(
    root=os.path.join(REPO, "validation-results"),
    provider=result.provider_name,
    glb_path=result.glb_path,
    result_dict=result.as_dict(),
    preview_src=preview_src,
    scores={"identity": IDENTITY, "quality": QUALITY},
    date=DATE,
)
print("saved comparison artifacts →", saved)
# Repeat for every provider (AVATAR_PROVIDER=trellis/triposr/instantmesh); then compare
# all validation-results/*/ side by side and fill the matrix in AVATAR_EVALUATION.md.
