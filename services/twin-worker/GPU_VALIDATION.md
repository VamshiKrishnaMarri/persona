# Twin-Worker GPU Validation Runbook

Validate **real model inference one model at a time** on a GPU-enabled host, in
the frozen order: **BiRefNet → SCHP → RTMPose → Metric3D → Anny**.

This runbook changes **no architecture** — the freeze holds. Enabling a model is
only: install its deps + set its weight env. Everything else stays on mock
fallback until you flip it. Rollback is unsetting one env var.

> Scope: this validates the worker pipeline (`pipeline/` + `pipeline/models/`).
> It does not modify Human Core, Avatar, or the pipeline framework.

---

## 0. Preconditions

- CUDA GPU host, Python 3.13, repo checked out, `cd services/twin-worker`.
- Base deps: `pip install -r requirements.txt`
- Model deps: `pip install -r requirements-models.txt` (or install per-model
  subsets as you go — recommended, so one model's stack can't mask another's).
  On CUDA, prefer `onnxruntime-gpu` over `onnxruntime` and the CUDA `torch` build.
- One or more **real capture images on local disk** (front view at minimum).
- Redis is only needed for the end-to-end queue test (§7); per-stage validation
  (§2–§6) needs no Redis and no NestJS.

### The provenance signal — the definitive "did the real model run?" check

Every `ModelStage` records a `<slot>Backend` entry in `ctx.artifacts`:

| Value | Meaning |
| --- | --- |
| `birefnet` / `schp` / `rtmpose` / `metric3d` / `anny` | real inference ran |
| `mock-fallback (<reason>)` | degraded to the mock; `<reason>` says why |

If you see `mock-fallback (...)`, the model did **not** run — read the reason
(torch/rtmlib/bpy unavailable, weights unset, weights path not found, load
failed). This is the primary acceptance gate for every model below.

### One-time: the per-stage validation harness (no Redis)

Save this as `gpu_validate.py` in `services/twin-worker/` **on the GPU host**
(scratch tool — do not commit; the freeze forbids adding pipeline code):

```python
# gpu_validate.py — validate ONE stage against a real image. Usage:
#   python gpu_validate.py <slot> /path/to/front.jpg [focalPx]
import sys, time
from pipeline import TwinPipelineContext
from pipeline.mock_stages import (
    SegmentingStage, HumanParsingStage, PoseEstimationStage,
    DepthEstimationStage, BodyReconstructionStage,
)
from pipeline.models import (
    BiRefNetStage, SchpStage, RtmPoseStage, Metric3dStage, AnnyBodyStage,
)

slot, img = sys.argv[1], sys.argv[2]
job = {
    "twinId": "val-1", "userId": "val", "heightCm": 178, "weightKg": 72,
    "imageRefs": [{"view": "front", "localPath": img}],
}
if len(sys.argv) > 3:
    job["focalPx"] = float(sys.argv[3])  # enables true metric depth (Metric3D)

STAGES = {
    "segmenting": BiRefNetStage(SegmentingStage()),
    "human_parsing": SchpStage(HumanParsingStage()),
    "pose_estimation": RtmPoseStage(PoseEstimationStage()),
    "depth_estimation": Metric3dStage(DepthEstimationStage()),
    "body_reconstruction": AnnyBodyStage(BodyReconstructionStage()),
}
stage = STAGES[slot]
print("availability:", stage.availability())          # ok=True means it CAN run
ctx = TwinPipelineContext(job=job)
t = time.perf_counter()
result = stage.run(ctx)
dur_ms = round((time.perf_counter() - t) * 1000, 1)
print("backend    :", ctx.get_artifact(f"{slot}Backend"))  # <-- must be the real name
print("status     :", result.status.value)
print("confidence :", result.confidence)
print("note       :", result.note)
print("duration_ms:", dur_ms)
print("artifacts  :", {k: v for k, v in ctx.artifacts.items() if k != f"{slot}Backend"})
```

> Note: `load_primary_image` currently resolves `imageRefs[].localPath` (or a
> `storageKey` that exists on local disk) — see the two `TODO(gpu)` gaps in §8.
> Use `localPath` pointing at a real file for all per-stage validation.

---

## 1. Validation loop (apply to every model)

For each model, in order:

1. **Enable** — install its deps, export its weight env.
2. **Verify availability** — `availability()` returns `ok=True`.
3. **Run** the harness against a real image.
4. **Assert** `backend == <real name>` (not `mock-fallback`).
5. **Check** confidence, latency, and the output artifact/asset against the
   acceptance criteria for that model.
6. **Record** `duration_ms` as the latency baseline for the later perf phase.
7. **Rollback check** — unset the weight env, re-run, confirm it degrades to
   `mock-fallback` cleanly (proves the kill switch).

Do **not** move to the next model until the current one passes.

---

## 2. BiRefNet — `segmenting`

**Enable**
```bash
pip install torch torchvision transformers pillow
export BIREFNET_WEIGHTS=ZhengPeng7/BiRefNet     # HF id, or a local checkpoint dir
python gpu_validate.py segmenting /data/captures/front.jpg
```
**Acceptance**
- `availability` → `ok=True`; `backend == "birefnet"`.
- `foregroundCoverage` is plausible for a framed person (~0.12–0.65); a value
  ≤0.02 or ≥0.98 forces `confidence == 0.5` (empty/whole-frame mask — investigate
  framing or the checkpoint).
- `confidence > 0.6` on a good silhouette.
**Rollback:** `unset BIREFNET_WEIGHTS` → next run shows `mock-fallback (weights unset ...)`.

---

## 3. SCHP — `human_parsing`

**Enable**
```bash
# SCHP is NOT a pip package: clone the repo onto PYTHONPATH.
git clone https://github.com/GoGoDuck912/Self-Correction-Human-Parsing /opt/schp
export PYTHONPATH=/opt/schp:$PYTHONPATH
export SCHP_WEIGHTS=/opt/schp/checkpoints/exp-schp-201908301523-atr.pth   # LIP/ATR/Pascal ckpt
python gpu_validate.py human_parsing /data/captures/front.jpg
```
**Acceptance**
- `backend == "schp"`.
- `parsing.labels` contains a realistic set of regions; `parsingRef` populated.
- `confidence` = mean per-pixel softmax prob (typically ~0.7–0.95). If the model
  outputs no meanProb, it falls back to the expected-parts fraction — confirm the
  fraction is high on a full-body capture.
**Rollback:** `unset SCHP_WEIGHTS` (or drop it from PYTHONPATH) → `mock-fallback`.

---

## 4. RTMPose — `pose_estimation`

**Enable**
```bash
pip install rtmlib onnxruntime-gpu numpy    # CUDA host; rtmlib auto-fetches ONNX weights (needs network first run)
python gpu_validate.py pose_estimation /data/captures/front.jpg
```
**Acceptance**
- `backend == "rtmpose"`.
- `pose[0].keypoints` has 17 COCO points, each `x`/`y` in [0,1]; `poseScore`
  populated; first keypoint is `nose`.
- `confidence` = mean keypoint score (~0.6–0.95). No person detected raises a
  non-retryable error (surfaces as a failed stage) — check framing.
**Rollback:** uninstall `rtmlib`/`onnxruntime-gpu` in a scratch venv, or run in an
env without them → `mock-fallback (rtmlib unavailable ...)`.

---

## 5. Metric3D — `depth_estimation`

**Enable**
```bash
# torch already installed (§2). torch.hub fetches weights on first use (needs network),
# or point at a local checkpoint:
export METRIC3D_WEIGHTS=/data/weights/metric3d_vit_small.pth    # optional
python gpu_validate.py depth_estimation /data/captures/front.jpg 1000   # <-- focalPx for true metric depth
```
**Acceptance**
- `backend == "metric3d"`.
- `depthRef` populated; `depthIsMetric == true` **only when `focalPx` is
  supplied** (otherwise up-to-scale — the note says so). Provide the capture's
  real focal length in px for metric validation.
- `confidence = 0.5 + 0.45 * validFraction`; a dense finite depth map → ~0.95.
  Low confidence ⇒ sparse/degenerate depth, investigate.
**Rollback:** `unset METRIC3D_WEIGHTS` and block hub (offline) → load fails →
`mock-fallback (load failed ...)`. (torch present + hub reachable will still load;
to force mock, run with `TWIN_FORCE_MOCK=1` or in a torch-less env.)

---

## 6. Anny — `body_reconstruction`

**Enable**
```bash
pip install bpy                                  # headless Blender wheel (large)
pip install <anny-package>                       # NAVER Anny + its Blender assets
export ANNY_ASSETS=/opt/anny/assets
python gpu_validate.py body_reconstruction /data/captures/front.jpg
```
**Acceptance**
- `backend == "anny"`.
- The stage set `ctx.human` with `metadata.bodyModelProvider == "anny"` and
  Anny's refined measurements folded into `estimatedMeasurements`.
- A `body` artifact (CanonicalBody) is present: `provider == "anny"`,
  `shapeParams`, `meshRef`, and `rig` populated. Confirm it is the
  provider-agnostic shape (never leaked to feature modules — ADR-011).
- `confidence` reflects the fit quality.
**Rollback:** `unset ANNY_ASSETS` → `mock-fallback (assets not found ...)`; the
mock still builds a valid CanonicalHuman from height.

> Standalone, Anny runs without upstream perception artifacts (they're optional
> inputs). To validate Anny consuming **real** segmentation/pose/depth, run the
> full pipeline (§7) with those models also enabled.

---

## 7. Full pipeline end-to-end (all models enabled)

With every weight env set from §2–§6:

```bash
# Terminal A — Redis + worker (from repo root):
docker compose up --build            # or: python worker.py  (with REDIS_URL set)

# Terminal B — enqueue via NestJS with the BullMQ driver:
QUEUE_DRIVER=bullmq <start the API>  # POST /api/v1/human-core/twin with a real capture
```

**Watch / assert**
- Progress events stream one per stage (`stage`, `pct`, `message`) → `ready`.
- The worker log prints `ready → <key> (confidence=…, <ms>)`.
- Job result = `{ canonicalHuman, storageKey, metrics }`:
  - `metrics.stages[*].status == "ok"`, each with a real `confidence` and a
    `durationMs` — **record these as the latency baseline**.
  - `metrics.overallConfidence` = weakest-link across stages (expect it gated by
    the lowest real signal — often pose or the fit).
- The stored `CanonicalHuman` (under `ARTIFACT_DIR`, default `./_artifacts`,
  key `twins/<user>/<twin>/canonical-human.json`) has real measurements and
  `metadata.bodyModelProvider == "anny"`.
- Re-run the §2–§6 per-stage checks if any slot silently degraded (the
  end-to-end result does not surface `<slot>Backend`; per-stage checks or logs
  are the source of truth until observability is added — §8).

---

## 8. Kill switch, rollback, and known gaps

**Kill switch (instant safe mode):** `export TWIN_FORCE_MOCK=1` → all slots run
their mocks regardless of weights. Per-model rollback: unset that model's weight
env; it auto-degrades on the next run.

**Known `TODO(gpu)` gaps — to be closed as an additive storage provider, NOT a
pipeline refactor (freeze-compliant):**
1. **Image fetch** — `load_primary_image` / BiRefNet's loader resolve a local
   `localPath`/`storageKey` on disk; production must fetch bytes from R2 by
   `storageKey`. Until then, per-stage validation uses `localPath`.
2. **Asset persistence** — BiRefNet's mask and Anny's mesh are referenced
   (`birefnet://…`, `anny://…`) but bytes are not yet written to storage.

These are the only blockers between "real inference validated" and "assets
usable downstream." Implement them behind a storage interface (new provider),
leaving the frozen pipeline untouched.

---

## 9. Exit criteria (sign-off before production)

- [ ] Each model, independently: `availability ok=True`, `backend` == real name,
      acceptance checks pass, latency recorded.
- [ ] Full pipeline: `ready`, all backends real, `CanonicalHuman` + `CanonicalBody`
      correct, `metrics` captured as baselines.
- [ ] Rollback verified: `TWIN_FORCE_MOCK=1` and per-env unset both degrade cleanly.
- [ ] The two `TODO(gpu)` gaps triaged (scheduled as the storage-provider task).

Once signed off, proceed to the sanctioned next phases in order:
**performance tuning → observability → production hardening** — each as new
stages/providers or ops config, never as changes to the frozen core.
