# Lightning AI validation notebooks

The standard place to validate every Persona model on **real Hugging Face weights**, on
Lightning AI GPU Studios. Each notebook doubles as the benchmark harness that fills
[`MODEL_REGISTRY.md`](../MODEL_REGISTRY.md) (runtime, peak GPU, quality, licensing).

Implementation order (see the finalized vision):

| Phase | Notebook | Produces |
|---|---|---|
| **1 — Perception foundation** | `phase1_perception.py` | InsightFace → BiRefNet → SCHP → RTMPose → a validated **CanonicalHuman** from a real photo |
| **2 — Avatar Engine** | `phase2_avatar_hunyuan3d.py` *(next)* | CanonicalHuman → **GLB** via the Avatar Engine (first provider: Hunyuan3D; peers: InstantMesh / TRELLIS / TripoSR) |
| **3 — Viewer** | app-side | Render the GLB in React Three Fiber / Three.js inside Persona |
| **4 — Validation** | all notebooks | Benchmark each model (quality, identity preservation, runtime, GPU, license) → registry |

## Validation runbook — 8 models, in order

Immediate priority: prove the **models** are good enough (the engine is already proven
against contracts). Validate one at a time, on real Hugging Face weights, recording
**real** numbers. Providers are heavy — install only the one under test.

| Order | Model | Notebook | Provider install (on the Studio) |
|---|---|---|---|
| 1 | InsightFace | `phase1_perception.py` | `insightface onnxruntime-gpu` |
| 2 | BiRefNet | `phase1_perception.py` | `torch torchvision transformers pillow` |
| 3 | SCHP | `phase1_perception.py` | SCHP repo on PYTHONPATH + `SCHP_WEIGHTS` |
| 4 | RTMPose | `phase1_perception.py` | `rtmlib onnxruntime-gpu` |
| 5 | Hunyuan3D | `phase2_avatar_hunyuan3d.py` | `hy3dgen` (`AVATAR_PROVIDER=hunyuan3d`) |
| 6 | InstantMesh | `phase2_avatar_hunyuan3d.py` | InstantMesh repo + `INSTANTMESH_REPO` |
| 7 | TRELLIS | `phase2_avatar_hunyuan3d.py` | TRELLIS (`AVATAR_PROVIDER=trellis`) |
| 8 | TripoSR | `phase2_avatar_hunyuan3d.py` | `tsr` (TripoSR) (`AVATAR_PROVIDER=triposr`) |

For avatars (5–8): set `AVATAR_ALLOW_MOCK=0` so a missing install fails loudly instead of
silently degrading to mock — you want the REAL provider or a clear error.

**Per model:** run the notebook → capture runtime + peak VRAM (the engine emits these) →
open the GLB in the R3F viewer → score it against **[`AVATAR_EVALUATION.md`](../AVATAR_EVALUATION.md)**
→ set `IDENTITY_SCORE`/`QUALITY_SCORE` and the notebook appends a **real** row to
[`BENCHMARK_RESULTS.md`](../BENCHMARK_RESULTS.md) via `bench.py` → bump the model's Status
in [`MODEL_REGISTRY.md`](../MODEL_REGISTRY.md). Set `PERSONA_REPO` to your repo checkout so
the recorder can find the docs.

After all 8, fill the comparison matrix + decision rule in `AVATAR_EVALUATION.md` — that's
the evidence for choosing the default provider.

## Run Phase 1

1. New Lightning AI GPU Studio → upload a **real, consented** photo as `sample_front.jpg`.
2. Open `phase1_perception.py` (percent-cell format — runs as a notebook), run the setup cell (pin versions), then top to bottom.
3. Inspect `phase1_out/`: `mask.png`, `canonical_human.json`, and the printed benchmark table.
4. Paste the benchmark numbers + your quality notes into `MODEL_REGISTRY.md`.

**Foundation first:** this CanonicalHuman is reused by avatar, try-on, stylist, shopping,
sizing, and wardrobe — validate it well before building the Avatar Engine on top.

**Notes**
- The model calls follow each library's public API but are **unverified until run on
  Lightning AI** — expect to pin versions and adjust on first execution.
- Identity is stored as an **additive** `CanonicalHuman.identity` block (ADR-011); the
  existing CanonicalHuman contract is unchanged.
- Single-photo metric measurements need scale — pass `HEIGHT_CM`; measurements remain
  low-confidence estimates until a scale/depth signal is added.
