# 0023 — Persona Digital Twin: Technology Evaluation & Decision Document

**Status:** Draft for decision (Phase 1 of PIC 6 — _Research First, Build Second_)
**Date:** 2026-07-29
**Scope:** Select the technology for a **recognizable, production-ready 3D Digital Twin** that becomes the foundation for Virtual Try-On, Sizing, the AI Stylist, and Shopping. No production code was written for this milestone — per the PIC 6 directive to evaluate before implementing.

---

## 0. TL;DR — the decision

1. **The "avatar service" we shipped is the wrong architecture for likeness.** Generic image-to-3D (Hunyuan3D/TRELLIS/Tripo/Meshy — including the mock we demoed) produces a static _prop_: a plausible body silhouette but a **generic, "melted" face with no identity** and unriggable triangle-soup topology. It will never make a user say "that looks like me." **We should redesign before building further** (PIC 6 explicitly permits this).

2. **A Digital Twin is two assets, not one, produced by two pipelines and scored separately:**
   - a **recognizable face/head** (FLAME head driven by an **ArcFace identity embedding**, MICA-style), and
   - a **parametric, measurable body** (SMPL/SMPL-X-class) for sizing + garment draping.
     Body-from-photo pipelines cannot produce recognizable faces — the face is too few pixels — so **face must be reconstructed from a dedicated close selfie.**

3. **Virtual Try-On, in production, is 2D/diffusion image warping — not 3D cloth simulation.** Google, Amazon (Diffuse-to-Choose), and SOTA research (IDM-VTON, TryOnDiffusion) warp images. → Persona's credible path is **2D diffusion try-on for the _look_ + a parametric body for the _fit/size_.** Full 3D cloth-sim on the twin is a later, high-cost tier, **not** the MVP. This materially lowers the fidelity bar the twin must clear.

4. **The 2026 vendor landscape is turbulent and must shape the choice:**
   - **Ready Player Me** — acquired by Netflix; **external API shut down 2026-01-31.** Eliminated.
   - **Meshcapade** (the commercial home of **SMPL**, the best measurable-body API) — acquired by Epic; **platform shutting down ~April 2026.** Do not architect on it.
   - **Hunyuan3D** — commercial-OK under 1M MAU **but license excludes the EU/UK/KR** (real risk for a consumer app). **Wonder3D** is **AGPL** (avoid in closed SaaS).

5. **No single vendor sells "recognizable + rigged + measurable + garment-ready" in one API.** The realistic build is a **composite** behind a provider abstraction.

6. **Recommendation (provisional, pending a measured benchmark):**
   - **Recommended primary:** **Didimo** — single selfie → fully-rigged full-body avatar (70 body + 138 face joints, 51/52 ARKit blendshapes, GLB/FBX) over a clean **REST photo→async→download** API that fits our NestJS+queue+React-Native pipeline.
   - **Backup:** **Avaturn** — the most photoreal recognizable single-selfie avatar and the most try-on-ready (custom-garment auto-fit), but integrates via an **embedded iframe/SDK** (awkward headless) and starts at **$800/mo**.
   - **Sizing engine (complement, not avatar):** **3DLOOK / Mobile Tailor** — 2 photos → 80+ body measurements via REST (the strongest _still-active_ metric option now that Meshcapade is closing).
   - **Body/garment "prop" fallback (identity-free):** **TRELLIS.2 (MIT, self-host)** or **Tripo API** for a static mannequin where likeness isn't needed.
   - **Mock provider retained** for offline/dev/CI.
   - **This is provisional.** PIC 6 requires selection by _measurement, not assumption_ — so the final lock happens only after the **benchmark in §7** is run on real labeled photos across the finalists.

7. **The architecture we already built is directionally reusable** (provider abstraction, async job queue, storage-by-key, status lifecycle, photos-as-temporary, versioning) — we **keep the platform skeleton** and **evolve `AvatarProvider` into a `DigitalTwinProvider` with separate Face + Body sub-providers + a fusion stage.**

---

## 1. Objective & method

Determine which technology generates the **most realistic, recognizable, production-ready Digital Twin** for Persona — _user likeness prioritized over architecture elegance_ — and, if warranted, redesign the pipeline before writing production code.

Four parallel evaluation streams, each verifying current (2024–2026) facts with citations and flagging unverified claims:

1. Open-source **human-specific** 3D reconstruction (PIFuHD, ICON, ECON, SIFU, TeCH, SiTH, 2K2K, GTA, LHM, IDOL, PSHuman, Gaussian humans).
2. **Generic image-to-3D** foundation models (Hunyuan3D 2.1/2.5/3.x, TRELLIS/TRELLIS.2, InstantMesh, Wonder3D, SF3D, Unique3D, CraftsMan, CharacterGen, StdGEN).
3. **Commercial avatar & 3D APIs** (Tripo, Meshy, Rodin/Hyper3D, Ready Player Me, Avaturn, in3D, Union Avatars, Didimo, Luma Genie, Pixcap, 3DLOOK, Meshcapade).
4. **Try-on/sizing requirements + benchmark methodology** (SMPL/SMPL-X, SHAPY/PIXIE/TokenHMR, FLAME/MICA/HRN, 2D vs 3D try-on, identity/measurement metrics).

Full findings + source URLs are archived with this evaluation. Key unverified items are listed in §9.

---

## 2. Reframing — what a "Digital Twin" actually is

**Finding (streams 1 & 4): the twin is two assets, produced and scored separately.**

| Sub-asset                      | Best technology                                                                                         | Why                                                                                                                                                  | "Good" metric                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **Recognizable face/head**     | FLAME head model driven by an **ArcFace/AdaFace identity embedding** (MICA ≈0.9 mm NoW; HRN for detail) | Identity lives in a face-recognition embedding, not mesh error. A dedicated **close selfie** carries enough face pixels; a full-body photo does not. | ArcFace cosine similarity(render, selfie) — the direct proxy for "looks like me" |
| **Parametric measurable body** | **SMPL/SMPL-X** shape from image + height/weight (SHAPY, PIXIE)                                         | Fixed topology → deterministic girth measurement, riggable (LBS), garment-sim compatible. A raw scanned mesh has none of these.                      | Measurement MAE (chest/waist/hip cm) + silhouette IoU                            |

**Finding (stream 4): production try-on is 2D, not 3D.** Google Shopping and Amazon try-on are diffusion image-warping ("no 3-D models"); research SOTA (IDM-VTON, TryOnDiffusion) is implicit 2D warping. **Implication:** the twin's job is (a) the emotional "it's me" (face) and (b) accurate **sizing** (parametric body); the _visual_ try-on render is best done by a 2D diffusion model, not by simulating cloth on a mesh. This is a strategic de-scoping that makes the MVP achievable.

**Finding (stream 4): sizing-from-photo is approximate.** Circumference error from a single photo is ~2–8 cm (SHAPY HBW); even 3D scanners differ from a tailor's tape by 1–4 cm. → Always ingest **stated height (and weight)** and prefer **≥2 photos (front + side)**; never drive size from one image alone. If face-identity-embedding confidence is low (small/blurry/occluded face, or multi-selfie embeddings disagree), **ask for another photo rather than guessing** — this is a first-class product rule, exactly as PIC 6 requires.

---

## 3. Comparison matrix (synthesized)

Ratings: ✅ strong · 🟡 partial/caveated · ❌ weak/absent. "Try-on-ready" = rigged humanoid + garment-compatible.

| Provider / method             | Category                | Face identity                  | Body/silhouette          | Parametric/measurable      | Rigged / anim-ready           | GLB                    | Inputs           | API model                        | Commercial license                    | Cost (cited)         | Verdict for Persona                                    |
| ----------------------------- | ----------------------- | ------------------------------ | ------------------------ | -------------------------- | ----------------------------- | ---------------------- | ---------------- | -------------------------------- | ------------------------------------- | -------------------- | ------------------------------------------------------ |
| **Didimo**                    | Commercial avatar       | 🟡 recognizable (game-grade)   | 🟡 preset topology       | ❌ fixed, not measurement  | ✅ 70+138 joints, 51/52 ARKit | ✅ GLB/FBX             | 1 selfie         | ✅ REST async                    | 🟡 sales-gated                        | quote (unverified)   | **Recommended primary**                                |
| **Avaturn**                   | Commercial avatar       | ✅ most photoreal recognizable | 🟡 preset body _types_   | ❌ preset, not sliders     | ✅ ARKit + Mixamo             | ✅ GLB                 | 1 selfie         | 🟡 iframe/SDK (no headless REST) | 🟡 PRO $800/mo                        | $800/mo → 1k avatars | **Backup** (best likeness/try-on, awkward integration) |
| **Union Avatars**             | Commercial avatar       | 🟡 photoreal-from-selfie       | 🟡                       | 🟡 parametric _unverified_ | 🟡 rig _unverified_           | ✅                     | 1 selfie         | ✅ API/SDK/iframe                | 🟡 from $99/mo                        | $99/mo (unverified)  | **Benchmark candidate**                                |
| **3DLOOK / Mobile Tailor**    | Metric body             | ❌ (not an avatar)             | ✅ metric body           | ✅ 80+ measurements        | 🟡 fit body                   | 🟡                     | 2 photos         | ✅ REST (Enterprise)             | 🟡 Enterprise                         | $99/mo Starter       | **Sizing engine (complement)**                         |
| **Tripo 3.0**                 | Generic 3D API          | ❌ generic character           | 🟡 prop                  | ❌                         | 🟡 auto-rig (generic)         | ✅                     | text/1img/4views | ✅ REST+webhook                  | ✅ PAYG, low lock-in                  | $0.20–0.30/gen       | Body/garment **prop** only                             |
| **Meshy 6**                   | Generic 3D API          | ❌                             | 🟡 prop                  | ❌                         | 🟡 rig API                    | ✅                     | text/img         | ✅ REST/webhook                  | 🟡 free=CC-BY; Pro=owned              | ~$0.60/gen           | Prop only                                              |
| **Rodin / Hyper3D**           | Generic 3D API          | 🟡 ChatAvatar face (heads)     | ✅ highest-fidelity mesh | ❌                         | ❌ (unverified)               | ✅                     | text/img         | ✅ submit→poll                   | 🟡 Business $120/mo                   | ~$0.40/gen (fal)     | Highest-fidelity **prop**; ChatAvatar = face-only      |
| **Hunyuan3D 2.1 / 2.5 / 3.x** | Generic 3D (open+API)   | ❌                             | ✅ strong prop + PBR     | ❌                         | 🟡 2.5 auto-rig (closed)      | ✅                     | 1 img            | self-host + API                  | ⚠️ **excludes EU/UK/KR**; 2.5+ closed | ~$0.05–0.48/gen      | Prop; **license risk**                                 |
| **TRELLIS.2-4B**              | Generic 3D (open)       | ❌                             | ✅ SOTA geometry+PBR     | ❌                         | ❌ triangle soup              | ✅ 4K                  | 1 img            | self-host                        | ✅ **MIT**                            | self-host GPU        | **Best open prop** (identity-free)                     |
| **ECON / SIFU / PSHuman**     | OSS human recon         | ❌ generic face                | ✅ best geometry         | 🟡 via SMPL-X              | 🟡 via SMPL-X                 | 🟡 OBJ                 | 1 img + SMPL-X   | ❌ research code                 | ❌ non-commercial + SMPL-X            | self-host            | Not productionizable now                               |
| **LHM / IDOL**                | OSS human (feed-fwd GS) | 🟡 poor–fair                   | ✅                       | 🟡                         | ✅ LBS animatable             | ❌ gaussians (not GLB) | 1 img            | ❌ research                      | 🟡 Apache code + SMPL-X dep           | self-host 16–24 GB   | Watch; not v1                                          |
| **ExAvatar**                  | OSS human (video)       | ✅ best likeness               | ✅                       | 🟡                         | ✅                            | 🟡                     | **video**        | ❌ research                      | 🟡                                    | per-subject          | Needs video; future                                    |
| **SMPL / Meshcapade**         | Parametric body API     | ❌                             | ✅                       | ✅ best                    | ✅                            | ✅                     | img/measure      | —                                | ❌ **shutting ~Apr 2026 (Epic)**      | (was €5k/yr)         | **Eliminated (defunct)**                               |
| **Ready Player Me**           | Commercial avatar       | 🟡 stylized                    | 🟡                       | ❌                         | ✅                            | ✅                     | selfie           | ❌ **API off 2026-01-31**        | —                                     | —                    | **Eliminated (defunct)**                               |
| **Mock (current)**            | Placeholder             | ❌                             | ❌ box                   | ❌                         | ❌                            | ✅                     | any              | in-proc                          | ✅                                    | free                 | Dev/CI/offline only                                    |

---

## 4. Category analysis — strengths / weaknesses / risks

### A. Commercial avatar platforms (Avaturn, Didimo, Union) — **the v1 path**

- **Strengths:** recognizable rigged humans from a single selfie today; GLB + ARKit blendshapes + Mixamo skeletons (animation-ready); managed, no GPU ops.
- **Weaknesses:** stylized-realistic (not photoreal); **preset bodies, not measurement-parametric** (so pair with a sizing engine); pricing is steep/gated; Avaturn integrates via iframe (awkward for a headless RN app).
- **Risks:** vendor volatility is proven (RPM died mid-evaluation); Didimo drifting toward game-NPC generation — confirm the avatar API is still first-class.

### B. Metric-body / sizing (3DLOOK; formerly Meshcapade/SMPL)

- **Strengths:** real measurements (80+) from 2 photos → drives size recommendation and garment draping; complements a visual avatar.
- **Weaknesses/risks:** **the open SMPL commercial route is closing (Meshcapade→Epic ~Apr 2026)**; self-hosting SMPL-X regressors (SHAPY/PIXIE) now has a murky commercial-license path. 3DLOOK is Enterprise-gated. **This is the biggest structural hole in the 2026 market.**

### C. Generic image-to-3D (Hunyuan3D, TRELLIS.2, Tripo, Meshy, Rodin)

- **Strengths:** excellent _object_ meshes, PBR textures, cheap ($0.02–0.48/gen), some MIT-licensed (TRELLIS.2).
- **Weaknesses:** **no identity** (generic face), unriggable topology → a static prop, not a twin.
- **Use:** identity-free **body/garment mannequin** or a "shop this look on a model" prop — never as the recognizable twin. Prefer **TRELLIS.2 (MIT)** or **Tripo** to dodge Hunyuan's regional-license risk.

### D. Open-source human reconstruction (ECON/SIFU/PSHuman/LHM/ExAvatar)

- **Strengths:** best raw geometry/silhouette; ExAvatar (video) gives real likeness; the future once mature.
- **Weaknesses/risks:** research code, non-commercial + **SMPL-X license** entanglement, GPU-heavy, no face identity without a bolt-on FLAME pipeline, not GLB-native (gaussians). **Productionizing = 2–4 CV engineers, 6–12 months, A100-class GPUs, legal clearance.** Not a v1.

---

## 5. Recommended architecture — the **Digital Human Platform** (design only; not yet built)

Evolve the existing avatar module (keep the async job queue, storage-by-key, status lifecycle, photos-as-temporary, versioning) into a **provider-agnostic Digital Human Platform** with the twin decomposed:

```
Guided Identity Capture (height [+weight/age/fitness]; front, L45, R45, side [, back]; + dedicated face selfie)
        ↓
Image Quality + Identity-Confidence Validation   ── low confidence → request more photos (don't guess)
        ↓
┌───────────────────────────┬───────────────────────────┐
│  BodyReconstructionProvider │  FaceReconstructionProvider │   (two independent ports)
│  → parametric body + shape  │  → identity-preserving head │
└───────────────────────────┴───────────────────────────┘
        ↓ Mesh/Identity Fusion (graft head → body)
        ↓ Rigging (humanoid skeleton + blendshapes)
        ↓ Texture Optimization → LOD Generation
        ↓ Storage (GLB + preview + measurements + metadata + provider + version + LODs + history)
        ↓  DIGITAL TWIN  ← independent of all consumers
        ↓
Consumers: AI Stylist · 2D-Diffusion Virtual Try-On · Sizing · Outfit Preview · Brand APIs
```

- **Provider abstraction (unchanged philosophy):** `DigitalTwinProvider` (or split `FaceProvider` + `BodyProvider` + optional `GarmentProvider`), each selected by config/DI — swapping is a binding change, not a logic rewrite. Implementations: `DidimoProvider`, `AvaturnProvider`, `ThreeDLookBodyProvider`, `TrellisPropProvider`, `MockProvider`.
- **A composite `DigitalTwinProvider` orchestrates sub-providers** so a single vendor OR a face+body composite both satisfy the same interface.
- **Sizing is a first-class output** (`measurements`), not a side effect — it feeds the recommendation engine we already have.
- **Try-on is a _consumer_** that calls a 2D diffusion service with the twin's face/body reference — kept out of the twin module (no coupling).
- Everything else already in place (async, fault-tolerance, temporary photos, delete, versioning) carries over.

---

## 6. Recommended provider & backup (justified) — provisional, pending §7 benchmark

| Role                                      | Recommendation                 | Justification                                                                                                                                                            | Backup                                                                                    |
| ----------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| **Recognizable rigged avatar (the twin)** | **Didimo**                     | Only live vendor offering **recognizable + fully-rigged full-body + ARKit blendshapes** over a **headless REST async API** that drops into our NestJS+queue+RN pipeline. | **Avaturn** (more photoreal + best garment auto-fit, but iframe/SDK + $800/mo)            |
| **Sizing / measurements**                 | **3DLOOK / Mobile Tailor**     | Best _still-active_ metric body (2 photos → 80+ measurements) after Meshcapade's shutdown; complements the avatar for real fit.                                          | Self-hosted SMPL-X regressor (SHAPY/PIXIE) — _pending a resolved commercial SMPL license_ |
| **Identity-free body/garment prop**       | **TRELLIS.2 (MIT, self-host)** | Highest-quality **open + cleanly-licensed** mesh+PBR; no regional-license risk.                                                                                          | **Tripo API** ($0.20–0.30/gen, low lock-in)                                               |
| **Dev / offline / CI**                    | **Mock** (already built)       | Keeps the pipeline testable with zero external dependency/cost.                                                                                                          | —                                                                                         |

**Why not the others:** RPM & Meshcapade are **defunct**; Hunyuan3D carries **EU/UK/KR license risk**; Wonder3D is **AGPL**; generic image-to-3D (Tripo/Meshy/Rodin) **cannot preserve identity**; OSS human recon is **not productionizable** on our timeline/team.

**This recommendation is explicitly provisional.** PIC 6 requires selection by _measured quality_, so it is not final until the benchmark below is run.

---

## 7. Benchmark plan — the gate before final provider lock

Assemble a fixed set of **20–50 consented subjects** with **ground-truth tailor measurements** + clean frontal selfies + full-body front/side. Run **Didimo, Avaturn, Union** (and, as an identity-free control, TRELLIS.2/Tripo) on **identical inputs**. Score:

| Metric                                     | How                                    | Pass threshold                                 | Weight      |
| ------------------------------------------ | -------------------------------------- | ---------------------------------------------- | ----------- |
| **Face identity distance**                 | ArcFace/AdaFace cosine(render, selfie) | ≥0.50 pass; **<0.30 reject/ask for new photo** | **Highest** |
| **Measurement MAE (sizing)**               | slice body girth loops vs tape (cm)    | ≤1.5 excellent · ≤3 usable · >5 fail           | **Highest** |
| Facial landmark error                      | NME vs selfie                          | ≤5%                                            | high        |
| Body silhouette IoU                        | SAM masks, same pose                   | ≥0.90 front / ≥0.85 side                       | high        |
| Face mesh accuracy (if scan)               | NoW-style mm                           | ≤1.1 (DECA) / ≤0.9 (MICA)                      | med         |
| Try-on image fidelity                      | SSIM/LPIPS + FID/KID + **human eval**  | LPIPS ≤0.15                                    | med         |
| Mesh quality                               | non-manifold/watertight                | 0 non-manifold                                 | med         |
| Texture res                                | UV dims; face ≥512²                    | ≥1024²                                         | med         |
| Gen time / file size / failure rate / cost | wall-clock / MB / % / $                | SLA ≤30 s · ≤15 MB · ≤5% · compare             | ops         |

Rank on a weighted score with **face-identity cosine** and **measurement MAE** dominant. **Publish mean ± std per provider + a per-subject failure log before locking.** ("Looks like me" and "fits like me" decide it.)

---

## 8. Privacy & security (carry into implementation)

- Encrypt uploaded capture images at rest during processing; **auto-delete originals after successful generation** (photos are temporary inputs by default — already our behavior).
- Full Digital Twin deletion (already built) + asset access scoped to the owning user (signed URLs, per-user keys — already our behavior).
- Face embeddings are biometric data — store only what's needed, document retention, and gate on explicit consent.

## 9. Risks & items to verify before committing budget

- **Vendor volatility (high):** RPM & Meshcapade both exited _during this evaluation_. Favor the provider abstraction; keep ≥2 live options warm.
- **Verify directly (unconfirmed by research):** Didimo current avatar-API availability + per-avatar price; Avaturn custom-body/measurement support + any headless endpoint; Union Avatars pricing/ARKit/parametric claims (site blocked crawlers); 3DLOOK API/Enterprise pricing; post-Epic SMPL commercial terms; Rodin auto-rig + fal.ai $0.40 figure.
- **Sizing gap:** the measurable-body market is thin post-Meshcapade — treat 3DLOOK dependency as a risk and keep the self-hosted SMPL-X path researched.
- **License:** avoid Hunyuan3D for EU/UK/KR users; avoid Wonder3D (AGPL); confirm every pretrained checkpoint's dataset license before shipping.

## 10. Recommended way to proceed

1. **Approve the redesign** (avatar-service → Digital Human Platform with Face + Body + fusion; try-on as a 2D-diffusion consumer). _Design only until approved._
2. **Green-light the benchmark:** provide/obtain trial API access for **Didimo + Avaturn (+ Union)** and a small **consented, measured photo set**; we run §7 and publish the report.
3. **Lock the provider on measured results**, then implement the composite behind the existing (evolved) abstraction — mock stays the default for dev/CI.
4. Wire **sizing (3DLOOK)** into the existing recommendation engine; add the **2D-diffusion try-on** consumer separately.

> **Bottom line:** the honest, research-backed answer is that a "that looks like me" twin is a **composite** (recognizable face + measurable body), the try-on visual is **2D diffusion**, and the market demands **provider-agnosticism** more than ever. We should **change the architecture before building**, then **choose the provider by benchmark, not assumption** — exactly what PIC 6 asks.

---

### Appendix — representative sources

Open-source human recon: ECON, SIFU, PSHuman (CVPR'25), LHM (ICCV'25, Apache), IDOL, ExAvatar (ECCV'24), SMPL-X license. Generic 3D: Hunyuan3D 2.1/2.5/3.x (+ region-excluded license), Microsoft TRELLIS / TRELLIS.2-4B (MIT), InstantMesh (Apache), Wonder3D (AGPL), SF3D, CharacterGen, StdGEN. Commercial: Tripo, Meshy, Rodin/Hyper3D, **Ready Player Me (Netflix, API off 2026-01-31)**, Avaturn, Didimo, Union Avatars, 3DLOOK, **Meshcapade (Epic, closing ~Apr 2026)**. Try-on & metrics: SHAPY, PIXIE, TokenHMR, MICA/FLAME/HRN, IDM-VTON, TryOnDiffusion, Google/Amazon try-on, ArcFace/AdaFace. (Full URLs retained in the evaluation working notes.)
