# Avatar Quality Evaluation Checklist

The **standard** for judging any avatar provider (Hunyuan3D, InstantMesh, TRELLIS,
TripoSR — and every future one). Every provider is scored against the **same** criteria
on the **same** held-out photos, so the default-provider decision is evidence-based, not
opinion. Fill one scorecard per provider from a real Lightning AI run; record the raw
numbers in [`BENCHMARK_RESULTS.md`](BENCHMARK_RESULTS.md) and the status in
[`MODEL_REGISTRY.md`](MODEL_REGISTRY.md).

**Method:** use a fixed evaluation set (≥5 consented subjects spanning skin tone, build,
hair, and clothing; ≥1 hard case each). Two reviewers score blind where possible; average.
Scores are **1–5** (5 best) unless noted. Judge the GLB in the actual React Three Fiber
viewer, not just a render the model ships.

---

## Criteria

| # | Criterion | What it measures | Scale | Persona "good enough" |
|---|---|---|---|---|
| 1 | **Facial identity preservation** | Does the avatar look like *this* person? (the headline for a fashion avatar) | 1–5 | **≥4** — a face that isn't recognizably them fails, regardless of other scores |
| 2 | **Body proportion accuracy** | Height/shoulder/torso/limb proportions vs. CanonicalHuman + photo | 1–5 | ≥3.5 |
| 3 | **Clothing preservation** | Are the worn garments reproduced (or cleanly handled if base-body)? | 1–5 | ≥3 (or N/A + note if the provider outputs a base body) |
| 4 | **Hair quality** | Shape, volume, hairline; no melted/floating hair | 1–5 | ≥3 |
| 5 | **Texture realism** | Skin/fabric texture, color fidelity, no smearing/baked lighting | 1–5 | ≥3 |
| 6 | **Mesh quality** | Watertight-ish, no holes/inversions, sane poly count, clean topology | 1–5 | ≥3.5 |
| 7 | **GLB compatibility** | Valid binary glTF; loads without errors; reasonable file size | PASS/FAIL | **PASS** (hard gate) |
| 8 | **Render quality in R3F** | How it actually looks in Persona's viewer (lighting, normals, materials) | 1–5 + PASS/FAIL loads | PASS + ≥3.5 |
| 9 | **Generation time** | Wall-clock per avatar (engine `generation_time_s`) | seconds | record; target < 60 s async |
| 10 | **GPU memory usage** | Peak VRAM (engine `gpu_memory_gb`) | GB | record; target fits ≤24 GB (cost) |
| 11 | **Failure cases** | How often / on what inputs it fails, degrades, or produces artifacts | rate + notes | document honestly — a fragile winner isn't a winner |
| 12 | **Commercial licensing suitability** | Can Persona ship it commercially, and where? | clean / conditional / non-commercial | gate for **default**; non-commercial ⇒ can't be default for launch |
| 13 | **Overall recommendation** | Synthesis of the above | adopt-as-default / supported / reject | see decision rule below |

---

## Per-provider scorecard (copy per provider)

```
Provider:            <name>            Model version: <...>
Eval set:            <N subjects, date>            GPU: <type>
--------------------------------------------------------------------
 1 Facial identity            _ / 5
 2 Body proportion            _ / 5
 3 Clothing preservation      _ / 5   (or N/A)
 4 Hair quality               _ / 5
 5 Texture realism            _ / 5
 6 Mesh quality               _ / 5
 7 GLB compatibility          PASS / FAIL
 8 Render in R3F              PASS / FAIL   quality _ / 5
 9 Generation time            ___ s (mean)
10 GPU memory (peak VRAM)     ___ GB
11 Failure cases              ___% failed; notes:
12 Commercial licensing       clean / conditional / non-commercial — <detail>
--------------------------------------------------------------------
13 Overall recommendation     adopt-as-default / supported / reject
    Rationale:
```

## Comparison matrix (fill after all providers are run)

| Criterion | Hunyuan3D | InstantMesh | TRELLIS | TripoSR |
|---|---|---|---|---|
| Facial identity (1–5) | | | | |
| Body proportion (1–5) | | | | |
| Mesh quality (1–5) | | | | |
| Render in R3F (1–5) | | | | |
| Generation time (s) | | | | |
| Peak VRAM (GB) | | | | |
| Licensing | Tencent (territorial+MAU) | Apache-2.0 | MIT | MIT |
| **Overall** | | | | |

---

## Decision rule — choosing the default provider

1. **Gates (must pass to be eligible as default):** GLB compatibility = PASS, Render in
   R3F = PASS, Facial identity ≥ 4, and commercial licensing acceptable for launch.
   A provider failing any gate can still be a **supported** provider, just not the default.
2. **Primary ranking among eligible providers:** facial identity, then overall render
   quality (criteria 2–8). This is a fashion product — likeness and believability win.
3. **Tiebreakers:** generation time, then GPU/VRAM cost, then failure rate.
4. **Licensing override:** if the top-quality model is non-commercial or territorially
   restricted (e.g. Hunyuan3D) and a near-equal MIT provider exists (TRELLIS/TripoSR),
   prefer the clean license for the default and keep the restricted one as supported —
   unless the quality gap is decisive. Record the reasoning.

Selecting/changing the default is a **config change** (`AVATAR_PROVIDER`), never code.

---

## When to re-run this checklist

- A new provider is added.
- A provider ships a new weights version.
- A regression is suspected (append a fresh `BENCHMARK_RESULTS.md` row; never overwrite).

This checklist is the permanent standard — the same bar for every avatar provider, now
and in the future.
