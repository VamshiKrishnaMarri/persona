# Benchmark Results (append-only)

A permanent historical record of every Lightning AI benchmark run. **Append, never
replace** — keeping the history is what makes provider decisions evidence-based over
time (a model that regressed, a driver change, a new weights version all stay visible).

Each run appends one row. Scores are 1–5 (5 best). Fill from the Lightning AI notebooks
(`lightning/`); the engine already emits `generation_time_s` + `gpu_memory_gb` per call.

**Columns:** date · model / version · task · GPU type · runtime (s) · peak VRAM (GB) ·
identity preservation (1–5) · visual quality (1–5) · commercial license · notes.

---

## Avatar generation

| Date | Model / version | GPU | Runtime (s) | Peak VRAM (GB) | Identity (1–5) | Quality (1–5) | License | Notes |
|---|---|---|---|---|---|---|---|---|
<!-- avatar-rows -->
| _example_ | Hunyuan3D-2 | A100-40GB | _TBD_ | _TBD_ | _TBD_ | _TBD_ | Tencent (territorial + MAU) | example row — delete on first real run |

## Perception (Phase 1)

| Date | Model / version | GPU | Runtime (s) | Peak VRAM (GB) | Quality (1–5) | License | Notes |
|---|---|---|---|---|---|---|---|
<!-- perception-rows -->
| _example_ | BiRefNet | T4 | _TBD_ | _TBD_ | _TBD_ | MIT | example row — delete on first real run |

---

## How to append a run

1. Run the relevant Lightning AI notebook (`lightning/phase1_perception.py`,
   `lightning/phase2_avatar_hunyuan3d.py`) on real weights.
2. Read `generation_time_s` / `gpu_memory_gb` (avatar) or the printed benchmark table
   (perception); rate identity + quality by eye against a held-out photo.
3. Add a **new row** here (never edit an old one) and update the model's `Status` +
   `Benchmark Results` in `MODEL_REGISTRY.md`.
4. If a provider now beats the current default on the numbers, propose the switch via
   config (`AVATAR_PROVIDER`) — evidence-based, no code change.
