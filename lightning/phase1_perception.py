# %% [markdown]
# # Phase 1 — Perception Foundation (Lightning AI)
#
# Runs the official perception stack on a **real photo** and assembles a
# `CanonicalHuman` — the single source of truth every Persona capability derives from
# (avatar, try-on, stylist, shopping, sizing, wardrobe).
#
#     photo → InsightFace → BiRefNet → SCHP → RTMPose → CanonicalHuman
#
# It also captures the benchmark fields for `MODEL_REGISTRY.md`
# (runtime + peak GPU per model). Run cell-by-cell on a Lightning AI GPU Studio.
#
# **Notes**
# - Pin exact versions on first run; the calls below follow each model's public API but
#   are unverified until executed on Lightning AI.
# - Identity lands in an **additive** `CanonicalHuman.identity` block — pre-authorized by
#   ADR-011 ("new signals e.g. Phase-2 face identity extend it"); it does not change the
#   existing CanonicalHuman contract.
# - Single-photo metric measurements need scale — pass the user's height; measurements
#   stay low-confidence estimates until a scale/depth signal is added.

# %%
# --- Setup (run once on the Studio) --------------------------------------------------
# !pip install -q insightface onnxruntime-gpu
# !pip install -q torch torchvision transformers pillow numpy   # BiRefNet (HF)
# !pip install -q rtmlib                                         # RTMPose (ONNX)
# SCHP is a repo, not a package:
# !git clone -q https://github.com/GoGoDuck912/Self-Correction-Human-Parsing /content/schp
#   and download an ATR/LIP checkpoint → set SCHP_WEIGHTS below.

# %%
import json
import os
import time

import numpy as np
from PIL import Image

PHOTO_PATH = os.environ.get("PHOTO", "sample_front.jpg")  # a real, consented full/half-body photo
HEIGHT_CM = float(os.environ.get("HEIGHT_CM", "178"))     # for measurement scale
SCHP_WEIGHTS = os.environ.get("SCHP_WEIGHTS", "/content/schp/checkpoints/exp-schp-atr.pth")
OUT_DIR = os.environ.get("OUT", "./phase1_out")
os.makedirs(OUT_DIR, exist_ok=True)

try:
    import torch

    DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
except Exception:
    torch, DEVICE = None, "cpu"

image = Image.open(PHOTO_PATH).convert("RGB")
rgb = np.array(image)
H, W = rgb.shape[:2]
print(f"photo {PHOTO_PATH}  {W}x{H}  device={DEVICE}")

BENCH: dict[str, dict] = {}  # model -> {runtime_s, peak_gpu_gb}


def bench(name: str):
    """Context manager: time a model call + record peak GPU (fills MODEL_REGISTRY)."""

    class _B:
        def __enter__(self):
            if torch and DEVICE == "cuda":
                torch.cuda.reset_peak_memory_stats()
                torch.cuda.synchronize()
            self.t0 = time.perf_counter()
            return self

        def __exit__(self, *exc):
            if torch and DEVICE == "cuda":
                torch.cuda.synchronize()
                gb = torch.cuda.max_memory_allocated() / 1e9
            else:
                gb = None
            BENCH[name] = {"runtime_s": round(time.perf_counter() - self.t0, 3), "peak_gpu_gb": gb and round(gb, 2)}
            print(f"  [{name}] {BENCH[name]}")

    return _B()

# %%
# --- AuraFace: face bbox + landmarks + 512-d identity embedding (commercial-clean) ----
# AuraFace (Apache-2.0) is an InsightFace drop-in — commercial-OK, unlike buffalo_l's
# non-commercial weights. Same FaceAnalysis API, just a downloaded model pack.
identity = None
with bench("auraface"):
    from huggingface_hub import snapshot_download
    from insightface.app import FaceAnalysis

    snapshot_download("fal/AuraFace-v1", local_dir="models/auraface")
    fa = FaceAnalysis(name="auraface", root=".",
                      providers=["CUDAExecutionProvider", "CPUExecutionProvider"])
    fa.prepare(ctx_id=0 if DEVICE == "cuda" else -1, det_size=(640, 640))
    faces = fa.get(rgb[:, :, ::-1])  # FaceAnalysis expects BGR
    if faces:
        f = max(faces, key=lambda x: (x.bbox[2] - x.bbox[0]) * (x.bbox[3] - x.bbox[1]))
        identity = {
            "provider": "auraface/AuraFace-v1",
            "embedding": f.normed_embedding.astype(float).tolist(),  # 512-d, additive block
            "bbox": [float(v) for v in f.bbox],
            "detScore": float(f.det_score),
        }
        print(f"  face det_score={identity['detScore']:.2f}  emb_dim={len(identity['embedding'])}")
    else:
        print("  no face detected")

# %%
# --- BiRefNet: subject matte / background mask ---------------------------------------
seg_path = None
with bench("birefnet"):
    from torchvision import transforms
    from transformers import AutoModelForImageSegmentation

    birefnet = AutoModelForImageSegmentation.from_pretrained("ZhengPeng7/BiRefNet", trust_remote_code=True)
    birefnet.to(DEVICE).eval()
    tf = transforms.Compose(
        [transforms.Resize((1024, 1024)), transforms.ToTensor(),
         transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])]
    )
    with torch.no_grad():
        pred = birefnet(tf(image).unsqueeze(0).to(DEVICE))
        mask = (pred[-1] if isinstance(pred, (list, tuple)) else pred).sigmoid()[0, 0].cpu().numpy()
    coverage = float((mask > 0.5).mean())
    seg_path = os.path.join(OUT_DIR, "mask.png")
    Image.fromarray((mask * 255).astype("uint8")).resize((W, H)).save(seg_path)
    print(f"  foreground coverage={coverage:.3f} → {seg_path}")

# %%
# --- SCHP: human parsing (body/clothing regions) -------------------------------------
parse_labels = []
with bench("schp"):
    try:
        import sys

        sys.path.append("/content/schp")
        import torch as _t
        import torch.nn.functional as F
        from networks import init_model  # SCHP repo

        schp = init_model("resnet101", num_classes=18, pretrained=None)
        state = _t.load(SCHP_WEIGHTS, map_location=DEVICE)
        schp.load_state_dict(state.get("state_dict", state))
        schp.to(DEVICE).eval()
        from torchvision import transforms as T

        t = T.Compose([T.Resize((473, 473)), T.ToTensor(),
                       T.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])])
        with _t.no_grad():
            logits = schp(t(image).unsqueeze(0).to(DEVICE))
            logits = logits[0] if isinstance(logits, (list, tuple)) else logits
            labels = F.softmax(logits, 1).argmax(1)[0].cpu().numpy()
        parse_labels = sorted(int(v) for v in np.unique(labels))
        print(f"  parse classes present: {parse_labels}")
    except Exception as e:  # SCHP repo/weights not set up yet
        print(f"  SCHP skipped ({type(e).__name__}: {e}) — set SCHP_WEIGHTS + repo on path")

# %%
# --- RTMPose: 17 COCO keypoints ------------------------------------------------------
pose_keypoints = []
COCO17 = ("nose", "left_eye", "right_eye", "left_ear", "right_ear", "left_shoulder",
          "right_shoulder", "left_elbow", "right_elbow", "left_wrist", "right_wrist",
          "left_hip", "right_hip", "left_knee", "right_knee", "left_ankle", "right_ankle")
with bench("rtmpose"):
    from rtmlib import Body

    body = Body(mode="balanced", backend="onnxruntime", device=DEVICE)
    kpts, scores = body(rgb[:, :, ::-1])
    if kpts is not None and len(kpts):
        pose_keypoints = [
            {"name": COCO17[i], "x": round(float(x) / W, 4), "y": round(float(y) / H, 4),
             "z": None, "score": round(float(scores[0][i]), 4)}
            for i, (x, y) in enumerate(kpts[0])
        ]
        print(f"  {len(pose_keypoints)} keypoints, mean score={np.mean(scores[0]):.2f}")
    else:
        print("  no person detected")

# %%
# --- Assemble CanonicalHuman (shape = packages/types/src/human-core.ts) ----------------
def kp(name):
    return next((k for k in pose_keypoints if k["name"] == name), None)


def dist(a, b):
    ka, kb = kp(a), kp(b)
    if not ka or not kb:
        return None
    return ((ka["x"] - kb["x"]) ** 2 + (ka["y"] - kb["y"]) ** 2) ** 0.5  # normalized units


# Rough, honest measurement estimates from pose + height scale (low confidence).
shoulder_norm = dist("left_shoulder", "right_shoulder")
shoulder_cm = round(shoulder_norm * H / max(1, W) * HEIGHT_CM * 0.5, 1) if shoulder_norm else None
mean_score = round(float(np.mean([k["score"] for k in pose_keypoints])), 3) if pose_keypoints else 0.0

canonical_human = {
    "schemaVersion": 1,
    "heightCm": HEIGHT_CM,
    "weightKg": None,
    "estimatedMeasurements": (
        {"shoulder": {"valueCm": shoulder_cm, "confidence": 0.4}} if shoulder_cm else {}
    ),
    "bodyShape": {
        "shoulderWidthCm": shoulder_cm,
        "torsoRatio": None,
        "legRatio": None,
        "bmi": None,
        "build": None,
    },
    "pose": [{"view": "front", "keypoints": pose_keypoints}] if pose_keypoints else [],
    "segmentationRef": seg_path,
    "confidence": round(min(mean_score, identity["detScore"] if identity else mean_score), 3),
    "metadata": {
        "pipelineVersion": "perception@phase1-lightning",
        "perceptionProvider": "auraface+birefnet+schp+rtmpose",
        "bodyModelProvider": None,  # set in Phase 2 by the Avatar Engine
    },
    # ADR-011 additive extension — does NOT alter the existing contract:
    "identity": identity,
    "parsingClasses": parse_labels,
}

ch_path = os.path.join(OUT_DIR, "canonical_human.json")
with open(ch_path, "w") as f:
    json.dump(canonical_human, f, indent=2)
print(f"\nCanonicalHuman → {ch_path}")

# %%
# --- Benchmark summary (paste into MODEL_REGISTRY.md) --------------------------------
print("\n=== Phase 1 benchmark (fill MODEL_REGISTRY.md) ===")
print(f"{'model':14} {'runtime_s':>10} {'peak_gpu_gb':>12}")
for name, m in BENCH.items():
    print(f"{name:14} {m['runtime_s']:>10} {str(m['peak_gpu_gb']):>12}")
print("\nAlso record by hand: output quality, identity preservation, commercial licensing.")
print("Validate the CanonicalHuman: face embedding present? mask clean? pose plausible? parse sane?")
