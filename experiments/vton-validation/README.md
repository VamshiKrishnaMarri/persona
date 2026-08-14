# VTON Validation Kit ($0)

Standalone research tooling to answer one question **before spending any money**:

> Is a free open-source 2D virtual try-on good enough to become a Persona feature — and where does it break?

**This is a sandbox.** It touches **none** of the frozen platform (Human Core, Avatar,
Twin Pipeline, API, mobile). Delete the folder and nothing else changes. Nothing here
is wired into the app.

**Licensing reality:** the OSS try-on models (CatVTON, IDM-VTON, Kolors weights) are
**non-commercial** — this kit is for **validation only**. A paid launch would move the
generator to fal.ai (~$0.04/img) or a registered/commercial license. See the teardown.

---

## What's here

| File | What it does | Runs where |
|---|---|---|
| `test_matrix.csv` | The ~40-cell test plan (garment × body × condition) you fill with your image pairs | edit locally |
| `run_tryon_space.py` | Batch-runs a **public HF try-on Space** over the matrix via `gradio_client`, saves outputs | **free** — laptop or free Colab (the Space's GPU does the work) |
| `SCORING.md` | The 1–5 rubric + pass thresholds | read |
| `scoring_sheet.csv` | Template you fill while reviewing outputs (2 reviewers) | edit locally |
| `aggregate_scores.py` | Reads the filled sheet → prints the go/conditional/no-go **scorecard** | **any** Python 3 (no deps, no GPU) |

Track A (Space API, above) needs **no GPU** and is the fastest $0 path. Track B
(self-host CatVTON with your own masks) is optional and documented at the bottom.

---

## Track A — batch-run a public try-on Space (recommended, $0, no GPU)

The Space's GPU does the inference; you just send image pairs. Works on a free Colab or
even your laptop.

```bash
pip install gradio_client pillow
# 1. Put your consented/stock images in ./people and ./garments
# 2. Fill test_matrix.csv (person_path, garment_path, ... per row)
# 3. IMPORTANT: confirm the Space's function signature first:
python -c "from gradio_client import Client; print(Client('Kwai-Kolors/Kolors-Virtual-Try-On').view_api())"
# 4. Run the batch (adjust --space / --api-name to match step 3):
python run_tryon_space.py --matrix test_matrix.csv --out ./outputs \
    --space Kwai-Kolors/Kolors-Virtual-Try-On --api-name /tryon
```

Outputs land in `./outputs/<id>.png` plus a `./outputs/run_log.csv` (id, latency, status).

> Public Spaces rate-limit and occasionally sleep. If you hit limits, **duplicate the
> Space** to your own free account (Spaces → ⋮ → Duplicate) and point `--space` at your copy.
> Try 2–3 Spaces (Kolors as the quality ceiling; a CatVTON Space for a self-hostable model).

---

## The workflow

1. **Assemble the test set** — consented team photos or **licensed stock only**. Never
   scrape or use real user data. Cover the matrix: tops **and bottoms**, multiple **skin
   tones** (fairness is a launch gate), busy backgrounds, arms-crossed (occlusion).
2. **Generate** — run Track A across the matrix (and Track B if you want the self-host path).
3. **Score** — 2 reviewers fill `scoring_sheet.csv` per output, **blind** to which model made it.
4. **Aggregate** — `python aggregate_scores.py scoring_sheet.csv` → the scorecard + verdict.
5. **Decide** — GO / CONDITIONAL (tops-only) / NO-GO, per `SCORING.md`.

---

## Track B (optional) — self-host CatVTON with Persona's own masks

Tests the *real* production contract: "our perception outputs → try-on". Run on free
Colab (T4, <8 GB VRAM). This is where Persona's existing **BiRefNet** (matte) and **SCHP**
(cloth-agnostic mask) feed the model — and where you find out if those masks are good
enough to drive try-on (mask quality is usually the #1 driver of output quality).

```bash
# On Colab (T4): clone CatVTON, install its requirements, then run its inference
# with (person, cloth, agnostic_mask). See github.com/Zheng-Chong/CatVTON.
# Feed the agnostic mask produced by SCHP (remove upper-clothes region) + BiRefNet (person matte).
```

Keep Track B notes in this folder as you go; it's a sandbox.

---

## What you hand back

The scorecard from `aggregate_scores.py`: pass rates per dimension, per garment
category, per skin tone, plus the GO/CONDITIONAL/NO-GO call and the recommended launch
generator. That's what greenlights (or kills) the feature — before a dollar is spent.
