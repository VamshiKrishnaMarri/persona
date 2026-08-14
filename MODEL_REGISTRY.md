# Persona Model Registry

The single source of truth for every AI model Persona adopts. Persona is built on
open-source models (Hugging Face), integrated behind provider-agnostic engines so a
model can be swapped when a **measured** better option appears. Providers are **peers**,
not "fallbacks" — the default is whichever currently wins on the benchmarks below.

**Related:** [`AVATAR_PROVIDER_SPEC.md`](AVATAR_PROVIDER_SPEC.md) (the provider contract) ·
[`BENCHMARK_RESULTS.md`](BENCHMARK_RESULTS.md) (append-only run history) ·
`services/twin-worker/avatar_engine/` (the Avatar Engine) · `lightning/` (validation notebooks).

**How to use this file**
- Every model added anywhere in Persona (perception, avatar, try-on, sizing, LLM,
  search, animation…) gets a row here — target is one registry for all 15–30 models.
- Benchmarks are filled from the Lightning AI validation notebooks (Phase 4). Until a
  model is validated with real weights, `Benchmark Results` = `TBD` and `Status` reflects
  where it is (Planned → Scaffolded → Validating → Validated → Supported).
- GPU/version figures marked *(confirm on Lightning AI)* are estimates until measured.

**Status legend:** `Planned` (chosen, not integrated) · `Scaffolded` (integration code
exists, mock/no real weights) · `Validating` (running on Lightning AI) · `Validated`
(real weights, benchmarked) · `Supported` (validated peer provider) · `Roadmap` (future).

---

## Summary

| Model | Purpose | Engine / Stage | License | Status |
|---|---|---|---|---|
| **InsightFace** | Face detect / align / **identity embedding** | Perception | code MIT · **weights non-commercial research** | Planned |
| **BiRefNet** | Background removal / subject matting | Perception | **MIT** ✅ | Scaffolded |
| **SCHP** | Human parsing / clothing segmentation | Perception | **MIT** ✅ | Scaffolded |
| **RTMPose** | Body landmarks / pose | Perception | **Apache-2.0** ✅ | Scaffolded |
| **Hunyuan3D** | Image → 3D avatar (GLB) | Avatar Engine — **initial** default (config; the real default is chosen by benchmarks) | Tencent Community (territorial + MAU limits) | Scaffolded |
| **InstantMesh** | Image → 3D mesh | Avatar Engine — provider | Apache-2.0 (code) | Scaffolded |
| **TRELLIS** | Image/text → 3D | Avatar Engine — provider | **MIT** ✅ (cleanest) | Scaffolded |
| **TripoSR** | Single image → 3D (fast) | Avatar Engine — provider | **MIT** ✅ | Scaffolded |
| LivePortrait | Avatar animation (portrait) | Animation (roadmap) | MIT-family | Roadmap |
| MuseTalk | Lip-sync animation | Animation (roadmap) | check per-repo | Roadmap |

> Licensing note for evidence-based switching: BiRefNet/SCHP/RTMPose are commercially
> clean. Among 3D generators, **TRELLIS and TripoSR are MIT** — the cleanest for
> commercial launch; **Hunyuan3D** currently leads on quality but its license restricts
> some territories and >100M MAU, and **InsightFace's pretrained weights are
> non-commercial research**. → Hunyuan3D is the quality default; TRELLIS is the clean
> switch if licensing bites at scale.

---

## Perception models (Phase 1 foundation — feed every capability)

### InsightFace
- **Purpose:** face detection, alignment, and a 512-d **identity embedding** (the signal that keeps avatars/try-on looking like *the user*).
- **Provider / version:** DeepInsight · `buffalo_l` (or `antelopev2`) *(confirm on Lightning AI)*.
- **License:** code MIT; **pretrained models are non-commercial research** — flag for commercial launch.
- **GPU:** ~2–4 GB *(confirm)*; runs CPU slowly.
- **Input:** RGB photo. **Output:** face bbox + 5 landmarks + normalized 512-d embedding.
- **Lightning notebook:** `lightning/phase1_perception.py`.
- **Status:** Planned (new — the one perception model not yet scaffolded).
- **Benchmark:** TBD (quality, identity preservation, runtime, GPU).

### BiRefNet
- **Purpose:** background removal / clean subject matte (foundation for parsing, pose, and avatar input).
- **Provider / version:** ZhengPeng7 · `ZhengPeng7/BiRefNet` (HF).
- **License:** **MIT** ✅.
- **GPU:** ~4–6 GB *(confirm)*.
- **Input:** RGB photo. **Output:** alpha matte / foreground mask.
- **Lightning notebook:** `lightning/phase1_perception.py`.
- **Status:** Scaffolded (worker stage `segmenting`, graceful mock). **Benchmark:** TBD.

### SCHP
- **Purpose:** human parsing / clothing + body-region segmentation.
- **Provider / version:** GoGoDuck912 · Self-Correction-Human-Parsing, ATR/LIP checkpoint.
- **License:** **MIT** ✅.
- **GPU:** ~4 GB *(confirm)*.
- **Input:** RGB photo. **Output:** per-pixel parse map (up to 20 classes).
- **Lightning notebook:** `lightning/phase1_perception.py`.
- **Status:** Scaffolded (worker stage `human_parsing`). **Benchmark:** TBD.

### RTMPose
- **Purpose:** body landmarks / pose.
- **Provider / version:** OpenMMLab via `rtmlib` (RTMDet + RTMPose, ONNX).
- **License:** **Apache-2.0** ✅.
- **GPU:** ~2–4 GB or CPU (ONNX) *(confirm)*.
- **Input:** RGB photo. **Output:** 17 COCO keypoints (normalized) + scores.
- **Lightning notebook:** `lightning/phase1_perception.py`.
- **Status:** Scaffolded (worker stage `pose_estimation`). **Benchmark:** TBD.

---

## Avatar Engine providers (Phase 2 — CanonicalHuman → GLB)

The **Avatar Engine** is provider-agnostic; the app never depends on any single model.

### Hunyuan3D — initial default (config; real default decided by benchmarks)
- **Purpose:** image → textured 3D mesh (GLB) for the avatar.
- **Provider / version:** Tencent · Hunyuan3D-2 / 2.1 *(confirm latest on HF)*.
- **License:** Tencent Community License — **territorial restrictions + >100M MAU condition**.
- **GPU:** high, ~16–24 GB+ *(confirm)*.
- **Input:** subject image (+ optional identity/pose conditioning). **Output:** GLB mesh (+ texture).
- **Lightning notebook:** `lightning/phase2_avatar_hunyuan3d.py` (Phase 2).
- **Status:** Scaffolded (`avatar_engine/providers/hunyuan3d.py`, graceful gating; awaiting Lightning validation). **Benchmark:** TBD (quality, identity preservation, runtime, GPU).

### InstantMesh — provider
- **Purpose:** image → 3D mesh (multiview → mesh).
- **Provider / version:** TencentARC · InstantMesh.
- **License:** Apache-2.0 (code); check bundled weights (uses Zero123++).
- **GPU:** ~16 GB *(confirm)*. **Input:** single image. **Output:** mesh (GLB/OBJ).
- **Status:** Scaffolded (`avatar_engine/providers/instantmesh.py`; repo-based, needs `INSTANTMESH_REPO`). **Benchmark:** TBD.

### TRELLIS — provider (cleanest license)
- **Purpose:** image/text → 3D (mesh / Gaussian / radiance).
- **Provider / version:** Microsoft · TRELLIS.
- **License:** **MIT** ✅.
- **GPU:** ~16 GB *(confirm)*. **Input:** image (or text). **Output:** 3D asset (GLB).
- **Status:** Scaffolded (`avatar_engine/providers/trellis.py`). **Benchmark:** TBD.

### TripoSR — provider (fast, MIT)
- **Purpose:** fast single-image → 3D mesh.
- **Provider / version:** Stability AI + Tripo · TripoSR.
- **License:** **MIT** ✅.
- **GPU:** ~6–8 GB, sub-second–seconds *(confirm)*. **Input:** single image. **Output:** mesh.
- **Status:** Scaffolded (`avatar_engine/providers/triposr.py`). **Benchmark:** TBD.

---

## Animation (roadmap — not first release)

### LivePortrait
- **Purpose:** animate a portrait/avatar from driving video/audio.
- **Provider:** KwaiVGI. **License:** MIT-family *(confirm)*. **Status:** Roadmap.

### MuseTalk
- **Purpose:** real-time lip-sync animation.
- **Provider:** TMElyralab. **License:** check per-repo. **Status:** Roadmap.

---

## Benchmark fields to record (Phase 4, per model, on Lightning AI)

For each model, capture and paste back into its row/section:
`output quality` · `identity preservation` · `runtime (s)` · `peak GPU (GB)` ·
`commercial licensing` · `Lightning notebook link` · `date / weights version`.

Keeping these current is what makes every provider swap **evidence-based**.
