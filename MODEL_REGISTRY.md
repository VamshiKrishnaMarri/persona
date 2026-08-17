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
| **AuraFace** | Face detect / align / **identity embedding** (InsightFace drop-in) | Perception — **preferred (commercial)** | **Apache-2.0** ✅ | Planned |
| InsightFace | Same, but **weights non-commercial** | Perception — dev only | code MIT · **weights non-commercial** | superseded by AuraFace |
| **BiRefNet** | Background removal / subject matting | Perception | **MIT** ✅ | Scaffolded |
| **SCHP** | Human parsing / clothing segmentation | Perception | **MIT** ✅ | Scaffolded |
| **RTMPose** | Body landmarks / pose | Perception | **Apache-2.0** ✅ | Scaffolded |
| **Avatar SDK / MetaPerson** | Any selfie → **full-body rigged dressable** GLB (hosted) | Avatar Engine — **default** (the product requirement) | Commercial SaaS (1st avatar free, then per-avatar credits) | Scaffolded |
| **PSHuman** | Single image → **human** 3D mesh (bust, un-rigged) | Avatar Engine — OSS human-specific | code **MIT** · weights **CC-BY-4.0** (SMPL-X separate) | Scaffolded |
| **Hunyuan3D** | Image → 3D (general) | Avatar Engine — provider | Tencent Community (excl. EU/UK/KR · **1M MAU** cap) | Scaffolded |
| **InstantMesh** | Image → 3D mesh | Avatar Engine — provider | Apache-2.0 (code) | Scaffolded |
| **TRELLIS** | Image → 3D | Avatar Engine — provider | **MIT** ✅ (cleanest) | Scaffolded |
| **TripoSR** | Single image → 3D (fast) | Avatar Engine — provider | **MIT** ✅ | Scaffolded |
| LivePortrait | Avatar animation (portrait) | Animation (roadmap) | MIT-family | Roadmap |
| MuseTalk | Lip-sync animation | Animation (roadmap) | check per-repo | Roadmap |

> Licensing note for evidence-based switching: **AuraFace** (Apache-2.0) replaces
> InsightFace for identity — commercially clean. BiRefNet/SCHP/RTMPose are clean.
> For a *human* avatar, **PSHuman** is human-specific (MIT/CC-BY) but needs >40 GB VRAM;
> among general generators **TRELLIS + TripoSR are MIT** (cleanest), while **Hunyuan3D**
> is Tencent-licensed (excludes EU/UK/South Korea; separate license above **1M MAU**).
> No single default is assumed — the real default is chosen from `BENCHMARK_RESULTS.md`.

---

## Perception models (Phase 1 foundation — feed every capability)

### AuraFace — identity (preferred, commercial-clean)
- **Purpose:** face detection, alignment, and a 512-d **identity embedding** (keeps avatars/try-on looking like *the user*).
- **Provider / version:** fal · `fal/AuraFace-v1` (ResNet100 ArcFace, retrained on commercial/public data).
- **API:** **InsightFace drop-in** — `snapshot_download("fal/AuraFace-v1", local_dir="models/auraface")` then `FaceAnalysis(name="auraface", root=".")`; embedding = `faces[0].normed_embedding` (512-d). `.prepare(ctx_id=0)` required.
- **License:** **Apache-2.0** ✅ (recognition head commercial-clean). *Caveat:* bundled detection/landmark ONNX look like stock InsightFace — verify provenance for strict commercial use.
- **GPU:** onnxruntime; **CPU-ok** (no torch). ~428 MB weights.
- **Output:** bbox + landmarks + 512-d L2-normalized embedding. Accuracy slightly below InsightFace ArcFace (weaker on extreme pose).
- **Lightning notebook:** `lightning/phase1_perception.py`. **Status:** Planned. **Benchmark:** TBD.

### InsightFace — dev/prototype only
- Same detect→align→embed pipeline (`buffalo_l`), but **pretrained weights are non-commercial** → **superseded by AuraFace** for anything shipping. Fine for local prototyping.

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

> **Key finding (user-validated):** OSS reconstruction models (PSHuman/Hunyuan3D/TRELLIS/
> TripoSR) rebuild only *what's in the photo* — a selfie → a **bust**, not a full body, and
> likeness is weak. Persona's requirement is *any selfie → complete full-body avatar*, which
> is a **generation** task. Only a hosted SaaS (Avatar SDK / Avaturn) does that. → `avatarsdk`
> is the **default**; the OSS providers remain for object/experimental 3D and degrade to mock.

### Avatar SDK / MetaPerson — default (any selfie → full-body rigged avatar)
- **Purpose:** hosted generation — one selfie → **complete, rigged, dressable full-body** GLB. The only thing that meets the product requirement (no GPU on our side).
- **Provider / version:** avatarsdk.com · Cloud API, pipeline `metaperson_2.0` (full-body realistic; subtype male/female).
- **API (verified):** OAuth2 client_credentials `POST /o/token/` → `POST /players/` → `POST /avatars/` (multipart photo + params) → poll `GET /avatars/{code}/` → `GET /avatars/{code}/exports/` → download GLB (ZIP) `.../files/avatar/file/`. Rigged + blendshapes + outfit.
- **License / cost:** commercial SaaS — **first avatar free, then per-avatar credits (no subscription)**; Pro ~$800/mo for volume. Ships the generated GLBs in-product under their commercial terms.
- **Setup:** `AVATARSDK_CLIENT_ID` + `AVATARSDK_CLIENT_SECRET` (dashboard: accounts.avatarsdk.com). Needs `requests`. No GPU.
- **Status:** Scaffolded (`avatar_engine/providers/avatarsdk.py`, full flow doc-grounded; gates to mock without creds). **Benchmark:** TBD (likeness, full-body quality, runtime, cost).
- **Alternative:** **Avaturn** (avaturn.me) — same category (selfie → full-body rigged GLB), Pro $800/mo.

### PSHuman — OSS human-specific (bust, not full body)
- **Purpose:** single image → textured 3D **human** mesh (CVPR 2025, multiview diffusion + ECON remesh). Human-specific → far better for people than general image-to-3D (which produced a generic bust).
- **Provider / version:** pengHTYX · weights `pengHTYX/PSHuman_Unclip_768_6views` (~3.95 GB).
- **API:** **CLI, not a Python class** — `python inference.py --config configs/inference-768-6view.yaml pretrained_model_name_or_path=... with_smpl=false validation_dataset.root_dir=<rgba dir>`. Two-stage (multiview → ReMesh). Provider shells out + converts OBJ→GLB.
- **License:** code **MIT**; weights **CC-BY-4.0** (commercial OK w/ attribution). ⚠️ runtime pulls in **SMPL-X** (separate/non-commercial license) — clear before commercial use.
- **GPU:** **>40 GB VRAM** (A100/A6000; **won't run on 24 GB**), ~1 min/image. Free test: HF Space `fffiloni/PSHuman` (ZeroGPU).
- **Input:** RGBA (bg removed), 768. **Output:** per-vertex-colored **OBJ** (un-rigged) → GLB.
- **Status:** Scaffolded (`avatar_engine/providers/pshuman.py`, needs `PSHUMAN_REPO`). **Benchmark:** TBD.

### Hunyuan3D — general image-to-3D
- **Purpose:** image → 3D mesh (general; strong on objects, generic on human faces).
- **Provider / version:** Tencent · `tencent/Hunyuan3D-2` (default, lighter) or `-2.1` (PBR). *Module path differs:* 2.0 `hy3dgen.shapegen`, 2.1 `hy3dshape`/`hy3dpaint`.
- **License:** Tencent Community — commercial OK **excluding EU/UK/South Korea**; separate license required above **1M MAU**.
- **GPU:** **~6 GB shape**, **~16 GB shape+texture** (2.0); 10/29 GB (2.1). Texture is a **separate** `Hunyuan3DPaintPipeline` (opt-in via `options["texture"]`).
- **Input:** **RGBA**. **Output:** untextured `trimesh` → GLB (+ optional texture pass).
- **Lightning notebook:** `lightning/phase2_avatar_hunyuan3d.py`.
- **Status:** Scaffolded (`avatar_engine/providers/hunyuan3d.py`). **Benchmark:** TBD.

### InstantMesh — provider
- **Purpose:** image → 3D mesh (multiview → mesh).
- **Provider / version:** TencentARC · InstantMesh.
- **License:** Apache-2.0 (code); check bundled weights (uses Zero123++).
- **GPU:** ~16 GB *(confirm)*. **Input:** single image. **Output:** mesh (GLB/OBJ).
- **Status:** Scaffolded (`avatar_engine/providers/instantmesh.py`; repo-based, needs `INSTANTMESH_REPO`). **Benchmark:** TBD.

### TRELLIS — provider (cleanest license)
- **Purpose:** image → 3D (Gaussian + mesh → textured GLB).
- **Provider / version:** Microsoft · **`microsoft/TRELLIS-image-large`** (not `JeffreyXiang/*`).
- **API:** `TrellisImageTo3DPipeline.from_pretrained(...).cuda()`; `.run(image, seed)` → dict `gaussian`/`radiance_field`/`mesh`; GLB via `postprocessing_utils.to_glb(gaussian[0], mesh[0], simplify=0.95, texture_size=1024)`. Set `SPCONV_ALGO=native` before import.
- **License:** **MIT** ✅ (code + weights). Install via repo `setup.sh` (custom CUDA: flash-attn, spconv, diffoctreerast, kaolin, nvdiffrast).
- **GPU:** ≥16 GB (verified on A100/A6000). **Input:** RGB. **Output:** textured GLB.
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
