# 0024 — Persona Digital Twin Platform: Engineering Blueprint (FROZEN)

**Status:** Frozen. Implementation-ready. Supersedes the option analysis in [0023](0023-digital-twin-technology-evaluation.md). _(Rev 2: renamed the engine to **Human Core**; introduced the provider-agnostic **`BodyModelProvider`** and the **`CanonicalHuman`** source-of-truth model; added ADR-011.)_
**Role:** Chief Architect decision — this document guides Persona development for the next ~12 months.
**Constraints (non-negotiable):** commercially usable · open-source wherever possible · self-hostable · modular · no vendor lock-in · no recurring per-generation API fees · no non-commercial model weights in shipped code.

> This is not a menu. Every decision below is **chosen**. Alternatives live only in the ADRs (§13), with the trade-offs we accept.

---

## 1. The architecture, in one paragraph (frozen)

Persona **owns** a **Human Core** engine — a **self-hosted, open-source composite pipeline** of independently-swappable stages, each powered by a commercially-clean (CC0/MIT/Apache/BSD) model, orchestrated asynchronously. **The Digital Twin (the rigged avatar/GLB) is an _output_ of the Human Core, not the core itself.** The engine's true product is a provider-independent **`CanonicalHuman`** — the single source of truth (measurements, pose, segmentation, body-shape descriptors, confidence) that **every downstream module consumes** (Stylist, Try-On, Sizing, Shopping). **No consumer ever depends on a body-model implementation (Anny/MakeHuman/…) — everything flows `provider output → CanonicalHuman → consumer`.** Reconstruction produces two assets: a **measurable, rigged parametric body** (Phase 1) and an **identity-preserving face** (Phase 2 — no commercially-clean face-identity model exists today, so Phase 1 uses a photo-projected face texture, honestly). The visual **Virtual Try-On is a 2D-diffusion consumer**, not 3D cloth simulation, and lives _outside_ the Human Core. Heavy CV/graphics run in a **self-hosted Python GPU worker**; the NestJS API owns orchestration, jobs, storage, and contracts. Every stage — including the body model, behind a **`BodyModelProvider`** interface — is swapped by changing a binding, never by touching a consumer.

**Frozen component choices:**

| Stage                         | Chosen (Phase 1)                                                        | License                                          | Why (short)                                                                                                                                                                                                                 |
| ----------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Person/foreground seg         | **BiRefNet** (+ SAM 2 for prompted)                                     | MIT / Apache                                     | Clean, SOTA edges (hair)                                                                                                                                                                                                    |
| Human parsing (parts/clothes) | **SCHP**                                                                | MIT                                              | De-facto try-on standard, cheap                                                                                                                                                                                             |
| 2D pose / keypoints           | **RTMPose** (+ **DWPose** whole-body)                                   | Apache                                           | Fast, clean; replaces OpenPose (non-commercial)                                                                                                                                                                             |
| Depth + normals               | **Metric3D v2** (+ Depth-Anything-V2-**Small**)                         | BSD-2 / Apache                                   | Only clean model giving _metric_ depth + normals                                                                                                                                                                            |
| **Parametric body**           | **Anny (NAVER)** — Apache-2.0, SMPL-free (backup: MakeHuman/MPFB2 CC0)  | **Apache-2.0 code + CC0/SOMA-Apache topologies** | Programmatic parametric body with interpretable metric params (height/weight/age/muscle), 163-bone rig, 564 blendshapes; **not SMPL-X (non-commercial)** — ADR-002. ⚠️ do _not_ ship Anny's optional `smplx` topology (NC). |
| Body fit → shape              | Measurement fit driving Anny's shape params                             | our IP                                           | Photo silhouette + depth + height → interpretable shape params                                                                                                                                                              |
| Face detect / landmarks       | **RetinaFace** / **MediaPipe FaceMesh**                                 | MIT / Apache                                     | Confidence gate + projection alignment                                                                                                                                                                                      |
| **Face identity geometry**    | **Phase 2** (photo-projection in P1)                                    | —                                                | No commercially-clean identity model today — ADR-004                                                                                                                                                                        |
| UV unwrap                     | **xatlas**                                                              | MIT                                              | Clean atlas for photo-projection                                                                                                                                                                                            |
| Texture (albedo)              | **Photo-projection** of captures                                        | our IP                                           | License-free, uses the real person's pixels                                                                                                                                                                                 |
| Rigging                       | **Anny skeleton (163 bones) + LBS + blendshapes** (fallback **UniRig**) | Apache / MIT                                     | Rig + skinning + 564 blendshapes ship with the body model; UniRig is the clean learned fallback                                                                                                                             |
| Mesh optimize / retopo        | **meshoptimizer**, **QuadriFlow**                                       | MIT                                              | Decimation + LODs, quad remesh                                                                                                                                                                                              |
| GLB + LOD + compression       | **glTF-Transform** / **gltfpack** + **Draco**                           | MIT / Apache                                     | Programmatic GLB pipeline                                                                                                                                                                                                   |
| Orchestration                 | trimesh + **Blender** (external process only)                           | MIT + GPL-as-process                             | Bake/export glue; ADR-010                                                                                                                                                                                                   |

**Trade-offs we accept (stated plainly):**

1. **No photoreal, geometry-accurate face in Phase 1.** A "that's exactly my face in 3D" twin from casual photos is _not achievable today with commercially-clean OSS_ (ArcFace weights + FLAME/BFM are all non-commercial). Phase 1 ships a **measurable body + a photo-textured head** (recognizable-from-the-front, not sculpted). True identity geometry is Phase 2, gated on self-training an identity model on **consented user data**.
2. **MakeHuman is less statistically rich than SMPL-X.** We accept slightly coarser shape control in exchange for a clean commercial license and zero vendor dependency. The provider interface lets us swap in SMPL-X later _if_ we license it.
3. **Sizing from photos is approximate (~2–8 cm girth error).** We require **stated height** and **≥2 views** and treat measurements as _assistive_, never authoritative — consistent with 0023.
4. **We run our own GPU.** Self-hosting trades ops burden for ownership, no per-generation fees, and no vendor lock-in — the correct trade for a bootstrapped platform that this becomes the core of.

---

## 2. Domain decomposition (bounded contexts)

Nine domains. Each **owns its data + rules**, exposes a **contract**, and depends only on other domains' contracts — never their internals. **The Digital Twin domain is independent of every consumer** (Try-On, Stylist, Shopping read it; it knows nothing about them).

| Domain                                 | Owns                                                                                                                     | Consumes                                  | Never owns                    |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- | ----------------------------- |
| **Identity**                           | User, auth, consent (incl. biometric consent), account deletion                                                          | —                                         | Any twin/wardrobe logic       |
| **Body Analysis**                      | Person seg, parsing, pose, depth/normals, **body measurements** (chest/waist/hip/height…)                                | Capture images                            | Mesh generation, face         |
| **Face Analysis**                      | Face detect/landmarks, **identity-confidence gate** (P1), identity embedding (P2, self-trained)                          | Face selfie                               | Body, mesh                    |
| **Avatar Generation** (Reconstruction) | Body-morph fit, face texture/geometry, **fusion → rig → texture → optimize → LOD → GLB**                                 | Body + Face analysis outputs              | Persistence policy, consumers |
| **Digital Twin**                       | Persistent twin: versions, assets (GLB/preview/LOD), measurements, provenance; lifecycle (create/regenerate/undo/delete) | Avatar Generation output                  | _How_ it's consumed           |
| **Virtual Try-On** (P2)                | Garment-on-user render (2D diffusion)                                                                                    | TwinRef (body ref/measurements) + garment | The twin asset itself         |
| **AI Stylist**                         | Outfit reasoning (already built)                                                                                         | TwinRef + Wardrobe                        | Twin generation               |
| **Shopping** (P2/P3)                   | Shopping suggestions (model exists)                                                                                      | Stylist output + measurements             | Twin generation               |
| **Wardrobe**                           | Garments, images, cataloguing (already built)                                                                            | —                                         | Twin                          |

**Contract carriers (the only things consumers hold):**

- **`CanonicalHuman`** — the provider-independent source of truth: `{ heightCm, estimatedMeasurements{chest,waist,hip,…,confidence}, segmentationRef, pose, bodyShape{shoulderWidth, torsoRatio, legRatio, …}, confidence, metadata{ pipelineVersion, provider } }`. Produced by Human-Core perception + body fit; **every downstream module consumes this**, never Anny/MakeHuman output.
- **`TwinRef`** — the visual handle: `{ twinId, version, canonicalHumanId, meshUrl, previewUrl, faceTextureUrl, status }`. Consumers that need the 3D asset hold this; those that only need shape/measurements hold `CanonicalHuman`.

---

## 3. Module structure & service boundaries

Two runtimes, one boundary. **The Node API never runs a CV model; the Python worker never owns business rules.**

```
apps/
  api/            NestJS (TS) — orchestration, jobs, storage, contracts, all domains' business logic
    src/modules/
      identity/            (evolve auth/users + consent)
      human-core/          ← THE ENGINE (evolves today's avatar/ module). Produces CanonicalHuman + the twin.
        capture/           guided-capture session + temporary images
        perception/        seg · parse · pose · depth/normals → assembles CanonicalHuman
        body/              BodyModelProvider (DI) → CanonicalBody   [Anny / MakeHuman / Mock adapters]
        face/              FaceProvider (P1 photo-projection; P2 identity)
        reconstruction/    orchestrates CanonicalHuman → body/face → fusion (dispatches to worker)
        rigging/           skeleton + LBS (from body model) / UniRig fallback
        export/            optimize · LOD · GLB
        entities/          CanonicalHuman (source of truth), plus twin persistence ports
        human-core.controller.ts / .service.ts / .module.ts
      avatar/              ← an OUTPUT module: persists the twin (DigitalTwin/TwinVersion/TwinAsset), serves TwinRef
      virtual-tryon/       (P2) 2D-diffusion consumer of CanonicalHuman + TwinRef
      stylist/ shopping/ wardrobe/   (existing; consume CanonicalHuman, never a body-model output)
  mobile/         Expo RN — guided capture wizard, processing, twin viewer, profile
services/
  twin-worker/    NEW — self-hosted Python (FastAPI) GPU service
    stages/       segmentation, parsing, pose, depth, body_fit, face, texture, rig, optimize, export
    engines/      makehuman/ (subprocess), blender/ (subprocess), models/ (SCHP, BiRefNet, RTMPose, Metric3D)
    worker.py     consumes twin.generate jobs; writes assets to R2 by key; posts status
packages/
  types/          @persona/types — DigitalTwin, TwinRef, BodyMeasurements, capture contracts (shared)
```

**Boundary rules (ADR-003):**

- Node API enqueues `twin.generate {twinId, version, captureImageKeys, height, …}` on **Redis/BullMQ**.
- The **Python worker** consumes the job, pulls capture bytes from R2 by key, runs the pipeline, writes `model.glb`/`preview.png`/`lods/`/`measurements.json` to R2 by key, and reports status transitions back (queue event or a signed callback to the API).
- **Blender & MakeHuman run only as arm's-length subprocesses** inside the worker (`blender --background --python …`) — never linked (ADR-010).
- The API's existing async skeleton (job queue, status lifecycle, storage-by-key, `MockProvider`, versioning, temporary-photos) is **reused** — this is an evolution of the shipped `avatar/` module, not a greenfield.

---

## 4. Database schema (Prisma; extends the existing `Avatar` model)

```prisma
enum TwinStatus { queued analyzing reconstructing finishing ready failed }         @@map("twin_status")
enum CaptureView { front left45 right45 side back face }                            @@map("capture_view")

model DigitalTwin {                        // one active twin per user (history via versions)
  id            String   @id @default(uuid()) @db.Uuid
  userId        String   @map("user_id") @db.Uuid
  activeVersion Int?     @map("active_version")     // points at the "current" version (undo = repoint)
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")
  deletedAt     DateTime? @map("deleted_at")
  user          User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  versions      TwinVersion[]
  @@index([userId]) @@index([deletedAt]) @@map("digital_twins")
}

model TwinVersion {
  id            String     @id @default(uuid()) @db.Uuid
  twinId        String     @map("twin_id") @db.Uuid
  version       Int                                   // monotonic per twin
  status        TwinStatus @default(queued)
  provider      String                                // "makehuman-fit@1", "smplx@1", …
  pipelineVersion String   @map("pipeline_version")   // stamp of the whole pipeline
  failureReason String?    @map("failure_reason")
  measurements  Json?                                 // {heightCm, chestCm, waistCm, hipCm, confidence, …}
  metadata      Json?                                 // provenance, per-stage timings, model versions
  createdAt     DateTime   @default(now()) @map("created_at")
  updatedAt     DateTime   @updatedAt @map("updated_at")
  twin          DigitalTwin @relation(fields: [twinId], references: [id], onDelete: Cascade)
  assets        TwinAsset[]
  @@unique([twinId, version]) @@index([twinId]) @@map("twin_versions")
}

enum TwinAssetKind { mesh_glb preview_png lod_glb face_texture measurements_json }  @@map("twin_asset_kind")
model TwinAsset {
  id           String        @id @default(uuid()) @db.Uuid
  twinVersionId String       @map("twin_version_id") @db.Uuid
  kind         TwinAssetKind
  storageKey   String        @map("storage_key")     // R2 key, never bytes
  lodLevel     Int?          @map("lod_level")        // for lod_glb
  contentType  String        @map("content_type")
  sizeBytes    Int?          @map("size_bytes")
  createdAt    DateTime      @default(now()) @map("created_at")
  version      TwinVersion   @relation(fields: [twinVersionId], references: [id], onDelete: Cascade)
  @@index([twinVersionId]) @@map("twin_assets")
}

model CaptureSession {                     // guided capture; images are TEMPORARY
  id         String   @id @default(uuid()) @db.Uuid
  userId     String   @map("user_id") @db.Uuid
  heightCm   Float?   @map("height_cm")
  weightKg   Float?   @map("weight_kg")
  ageRange   String?  @map("age_range")
  keepPhotos Boolean  @default(false) @map("keep_photos")   // explicit opt-in; else auto-deleted
  createdAt  DateTime @default(now()) @map("created_at")
  images     CaptureImage[]
  @@index([userId]) @@map("capture_sessions")
}

model CaptureImage {                       // encrypted, auto-deleted after success unless kept
  id         String      @id @default(uuid()) @db.Uuid
  sessionId  String      @map("session_id") @db.Uuid
  view       CaptureView
  storageKey String      @map("storage_key")
  deletedAt  DateTime?   @map("deleted_at")
  session    CaptureSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  @@index([sessionId]) @@map("capture_images")
}
```

Notes: **face identity embeddings are NOT stored in Phase 1.** When Phase 2 adds them, they go in a separate `FaceIdentity` table gated by biometric consent (ADR-009) — additive, no migration of the above.

---

## 5. Storage layout (R2, keys only — never bytes in DB)

```
captures/{userId}/{sessionId}/{view}.jpg         ← TEMPORARY. Encrypted. Auto-deleted after twin ready (unless keepPhotos).
twins/{userId}/{twinId}/v{n}/model.glb           ← the twin mesh (rigged)
twins/{userId}/{twinId}/v{n}/preview.png         ← preview raster
twins/{userId}/{twinId}/v{n}/lods/lod{k}.glb     ← LOD chain
twins/{userId}/{twinId}/v{n}/face.ktx2|png       ← face/body texture
twins/{userId}/{twinId}/v{n}/measurements.json   ← body measurements + confidence
```

Retention: captures deleted on success (default) or on session TTL (e.g. 24h) if generation never completes; twin assets live until the user deletes the twin (cascade → R2 delete). All access via short-lived per-user signed URLs.

---

## 6. Processing pipeline (frozen stages; each isolated & swappable)

```
Capture (guided: height req; front,L45,R45,side[,back]; + face selfie)
  → Validation      quality gate (blur/lighting/occlusion/pose) + identity-confidence gate → low ⇒ ask for more photos
  → Perception      BiRefNet/SAM2 seg · SCHP parse · RTMPose/DWPose pose · Metric3D depth+normals
  → CANONICAL HUMAN assemble the provider-independent source of truth (measurements, pose, shape, confidence)
  → Face Analysis   RetinaFace/MediaPipe detect+landmarks  [P2: self-trained identity embedding] → folds into CanonicalHuman
  → BodyModelProvider(CanonicalHuman) → CanonicalBody   [Anny impl; MakeHuman/Mock behind the same interface]
  → Face            P1: project front selfie onto head UVs   |   P2: identity-driven face geometry + blend
  → Fusion          graft head, resolve neck seam
  → Rig             MakeHuman skeleton + LBS weights (fallback UniRig)
  → Texture         photo-projection via xatlas UV; bake (Blender subprocess)
  → Optimize/LOD    meshoptimizer decimate → QuadriFlow (if retopo) → LOD chain
  → Export          glTF-Transform/gltfpack + Draco → GLB(+LODs)
  → Store           R2 by key; write TwinAsset rows; delete temporary captures
  → Notify          status ready; emit TwinRef
```

**Phase gating inside the pipeline:** P1 ships Capture→Body Analysis→Body Recon→(photo-projection Face)→Rig→Texture→Optimize→Export→Store. **Face Analysis identity** + geometry-accurate face are P2. Virtual Try-On is a **separate consumer**, not a pipeline stage.

---

## 7. Background jobs

- **Queue: Redis + BullMQ** (Redis already provisioned via `REDIS_URL`). Replaces the in-process queue for the heavy path (ADR-007). The in-process adapter stays for tests/mock.
- **Job types:** `twin.generate`, `twin.regenerate`, `capture.cleanup` (delete temporary images), `twin.delete-assets`.
- **Consumer:** the Python `twin-worker` (GPU). Concurrency = number of GPU workers; jobs are **idempotent** (keyed on `twinVersionId`), **retryable** with backoff (transient failures), and **time-boxed** (SLA; timeout → `failed`).
- **Status lifecycle:** `queued → analyzing → reconstructing → finishing → ready | failed`, with a `progress` field for the mobile processing screen. The client polls `GET /twin/:id` (Phase 1); Phase 2 upgrades to push (SSE/WebSocket).

---

## 8. API contracts (v1)

```
POST   /capture/sessions            {height, weight?, ageRange?, keepPhotos?} → {sessionId, uploadTickets[]}
POST   /capture/sessions/:id/images {view, imageId}                          → {ok}   (reuses media upload)
POST   /twin/generate               {sessionId}                              → TwinView(status=queued)
GET    /twin/:id                                                             → TwinView   (poll)
GET    /twin/me                                                             → TwinView | 404
POST   /twin/:id/regenerate         {sessionId}                              → TwinView(new version)
POST   /twin/:id/activate-version   {version}                                → TwinView   (undo/switch)
DELETE /twin/:id                                                            → 204        (cascade assets)
GET    /twin/:id/measurements                                               → BodyMeasurements
```

`TwinView = { id, version, status, provider, meshUrl|null, previewUrl|null, faceTextureUrl|null, measurements|null, failureReason|null, createdAt, updatedAt }`. Consumers (Try-On/Stylist) receive `TwinRef` = the subset they need. All guarded, user-scoped, feature-flagged.

---

## 9. Mobile flow

**Guided capture** (premium, overlays): height (required) → optional weight/age/fitness → per-view camera with **silhouette overlays** (front, L45, R45, side, [back], face selfie) → per-shot on-device pre-checks (face present, full body in frame, upright) → upload. **Reject** blurry/dark/occluded/sitting/mirror-crop with actionable guidance; server re-validates + can **request more photos** on low confidence. **Processing** screen polls status with human-readable stage. **Result**: preview + (Phase 1.5) interactive GLB viewer. **Profile** hosts the twin.

> **3D viewer note (realistic):** an in-app interactive GLB viewer needs a native module (`react-native-webview` + `<model-viewer>`, or `expo-gl`+three) → **one native rebuild**. Phase 1 ships the **preview (zoom/fullscreen)**; the interactive viewer is a scoped **Phase 1.5** item.

---

## 10. Failure handling

Every stage returns a typed result; **expected failures never 500**. Provider/worker errors, timeouts, low-quality photos, and low identity-confidence all resolve to `failed` with a friendly, actionable `failureReason` (or a "send another photo" prompt). Retries with backoff for transient worker/queue errors; partial results are discarded atomically (a version is `ready` only when all required assets are stored). `MockProvider` is always available so the platform runs with zero external dependencies in dev/CI/offline.

---

## 11. Versioning & future-proofing

- **`TwinVersion` is monotonic;** regenerate = new version; **undo = repoint `activeVersion`;** full history retained.
- **Provider + pipelineVersion stamped** on every version → reproducible, and a body-model swap (MakeHuman→SMPL-X) or higher-res regen is just a new version with a new provider tag.
- **No schema change needed** for: higher-resolution regen (new assets, same tables), animated avatars / expressions (add `TwinAssetKind` values + metadata), cloth sim (consumer-side). `TwinAsset.kind` + `metadata` JSON absorb new asset types.

---

## 12. Security & privacy (first-class)

- **Capture images are sensitive biometric inputs.** Encrypt at rest (R2 SSE + app-level envelope where feasible), **auto-delete after successful generation** (default), explicit **`keepPhotos` opt-in** to retain, session TTL cleanup for abandoned captures.
- **Consent:** explicit biometric-data consent recorded (Identity domain) before capture; Phase-2 face embeddings stored only under that consent with documented retention + region rules.
- **Ownership:** twin assets are per-user, accessed only via short-lived signed URLs; **full twin deletion** cascades DB rows + R2 objects. Sharing is opt-in only.
- **Model provenance:** ship only CC0/MIT/Apache/BSD weights; no non-commercial weights in the deployed worker (enforced in CI license check). Blender/MakeHuman invoked as external processes only (ADR-010).

---

## 13. Roadmap

**Phase 1 — Persona MVP (self-owned body twin).** Guided capture → Body Analysis (seg/parse/pose/depth → measurements) → **MakeHuman body fit** → **photo-projected face texture** → rig → texture → optimize/LOD → **GLB** → store. Sizing feeds the existing recommendation engine. Python `twin-worker` + BullMQ + the evolved `digital-twin/` module; `MockProvider` default until the worker is deployed. Deliverable: a **measurable, rigged, downloadable body twin** with a front-recognizable textured head. _(Try-on not included.)_

**Phase 2 — Identity + Try-On.**

- **Face identity:** self-train the MIT **ArcFace/AdaFace code on consented Persona user photos** → identity-confidence gate + identity-driven face geometry (photogrammetry from the multi-selfie capture, or a permissive morphable model). "Looks like me" graduates from projected-photo to geometry.
- **2D-diffusion Virtual Try-On** as a consumer (self-hosted IDM-VTON-class model, license-audited) using `TwinRef`.
- Interactive **in-app 3D viewer**; push status; measurement accuracy pass (side-view fusion).

**Phase 3 — Long-term differentiation.** Gaussian-splat photoreal twins (**gsplat, Apache — never the Inria `diff-gaussian-rasterization`, which is non-commercial**); **video capture** (ExAvatar-class) for true likeness; facial expressions / blendshapes; 3D cloth simulation tier; motion capture; Brand APIs consuming `TwinRef`. Re-evaluate a commercial SMPL-X license _only if_ measured quality demands it (swap via `BodyProvider`).

---

## 14. Architecture Decision Records

**ADR-001 — Own a composite OSS pipeline; do not buy an avatar SaaS.**
_Decision:_ build/self-host. _Alternatives:_ Didimo/Avaturn/RPM (0023). _Why:_ bootstrapped economics (no per-gen fees), the twin is Persona's core differentiator, and 2026 proved vendor volatility (RPM API dead, Meshcapade closing). _Trade-offs:_ we carry GPU ops + integration effort. _Risks:_ engineering complexity; mitigated by phasing + `MockProvider`. _Migration:_ the `DigitalTwinProvider` interface can wrap a SaaS later if ever needed — no lock-in either direction.

**ADR-002 — Body model = Anny (NAVER, Apache-2.0) behind a `BodyModelProvider` interface, not SMPL-X; MakeHuman/MPFB2 (CC0) as backup.**
_Decision:_ Anny is an **implementation of `BodyModelProvider.estimateBody(canonicalHuman) → CanonicalBody`** — never referenced directly by any consumer. **Anny** as the parametric body — Apache-2.0 code with CC0/SOMA(Apache) topologies, SMPL-free, exposing interpretable metric shape params (height/weight/age/muscle), a 163-bone skeleton + skinning, and 564 blendshapes; fit its shape params to photo-derived measurements. **MakeHuman/MPFB2** (CC0 output meshes) is the drop-in backup (Anny derives its anthropometry from the MakeHuman lineage). _Alternatives:_ SMPL/SMPL-X/STAR/SUPR (all Max-Planck **non-commercial**; commercial via Meshcapade, closing under Epic). _Why:_ Anny is the cleanest _and_ most programmatic commercial-usable parametric body — no subprocess wrangling, metric params ideal for sizing, rig+blendshapes included; it satisfies every constraint (Apache/CC0, self-hostable, no lock-in). _Trade-offs:_ newer/less battle-tested than SMPL-X and a smaller shape space; must **exclude Anny's optional `smplx` topology** (non-commercial). _Risks:_ fit accuracy for sizing (mitigated by height input + ≥2 views + treating measurements as assistive) and Anny's maturity (mitigated by the MakeHuman/MPFB2 CC0 fallback behind the same interface). _Migration:_ `BodyProvider` interface → swap to MakeHuman, or to a commercially-licensed SMPL-X, as a new provider + twin version, with no consumer changes.

**ADR-003 — Split runtime: NestJS orchestration + self-hosted Python GPU worker.**
_Decision:_ Node owns API/jobs/storage/contracts; a Python FastAPI worker runs all CV/graphics; communicate via BullMQ + R2-by-key. _Alternatives:_ run models in Node (no mature CV stack), or a SaaS inference API (violates constraints). _Why:_ the entire OSS model ecosystem is Python/PyTorch + Blender. _Trade-offs:_ a second service + language to operate. _Risks:_ boundary/versioning drift; mitigated by a shared contract in `@persona/types` and job idempotency. _Migration:_ workers scale horizontally; GPU can move host without API change.

**ADR-004 — Face identity is Phase 2; Phase 1 uses photo-projection.**
_Decision:_ no geometry-accurate identity face in MVP. _Alternatives:_ FLAME/BFM 3DMM + ArcFace (all non-commercial weights), or invent something (rejected — "do not invent"). _Why:_ there is **no commercially-clean face-identity model today**. _Trade-offs:_ MVP face is front-recognizable texture, not sculpted. _Risks:_ "looks like me" expectation gap; mitigated by honest UX copy + the body/measurement value + a concrete P2 path. _Migration:_ `FaceProvider` interface; P2 self-trains ArcFace (MIT code) on consented data.

**ADR-005 — Virtual Try-On is 2D diffusion, decoupled from the Twin.**
_Decision:_ try-on is a Phase-2 consumer running a 2D-diffusion model, not 3D cloth sim on the mesh. _Alternatives:_ 3D garment simulation (high cost, needs cloth assets + sim). _Why:_ production try-on (Google/Amazon/IDM-VTON) is 2D; far cheaper, credible visual. _Trade-offs:_ not physically simulated fit. _Risks:_ garment/pose generalization; mitigated by pairing with parametric-body _sizing_ for the fit claim. _Migration:_ 3D cloth sim is an additive P3 tier reading the same `TwinRef`.

**ADR-006 — Per-stage provider abstraction + DI (keep the shipped pattern).**
_Decision:_ every stage is an interface (`BodyProvider`, `FaceProvider`, seg/pose/depth adapters) selected by config. _Why:_ modularity + no lock-in + independent replaceability (core mandate). _Trade-offs:_ a little indirection. _Risks:_ interface churn; mitigated by stabilizing `TwinRef`/contracts early. _Migration:_ the _point_ — swaps are binding changes.

**ADR-007 — Jobs on Redis/BullMQ, not in-process.**
_Decision:_ BullMQ (Redis already in env) for `twin.*` jobs. _Alternatives:_ keep in-process (fine for mock, not for minutes-long GPU jobs across a separate worker). _Why:_ cross-service dispatch, retries, backoff, durability. _Trade-offs:_ Redis dependency (already present). _Migration:_ in-process adapter retained behind the `JobQueue` port for tests.

**ADR-008 — Face-identity weights: self-train on consented data (P2), never ship non-commercial weights.**
_Decision:_ when P2 lands, train the MIT ArcFace/AdaFace _code_ on Persona's consented user photos (or a commercially-licensed set). _Alternatives:_ ship InsightFace/AdaFace pretrained weights (non-commercial — rejected), buy a license (option, not default). _Why:_ a fashion app already collects consented images; keeps us clean + owned. _Risks:_ training cost/quality, dataset governance; mitigated by starting with confidence-gating only. _Migration:_ `FaceProvider` swap.

**ADR-009 — Photos temporary + encrypted; biometric consent gated.**
_Decision:_ captures encrypted, auto-deleted post-success (opt-in to keep); explicit biometric consent before capture; embeddings (P2) only under consent. _Why:_ legal/ethical baseline for face/body data. _Trade-offs:_ can't silently reuse photos for retraining (good). _Risks:_ regional biometric law (BIPA/GDPR); mitigated by consent records + retention policy in the Identity domain.

**ADR-010 — GPL/AGPL tools (Blender, MakeHuman) only as arm's-length external processes.**
_Decision:_ invoke via CLI/subprocess (`blender --background --python`), never link; consume only their CC0/your-IP _outputs_. _Alternatives:_ PyMeshLab/Instant-Meshes linked (would impose copyleft — rejected). _Why:_ FSF treats separate processes as separate works; outputs aren't covered by the tool's license; Blender is GPL (no AGPL network clause). _Risks:_ packaging discipline; mitigated by a CI check that no GPL lib is imported in-process and no GPL binary is bundled/distributed.

**ADR-011 — Canonical Human Representation is the sole source of truth; no consumer touches a body-model output.**
_Decision:_ the Human Core emits a provider-independent **`CanonicalHuman`** (measurements, pose, segmentation ref, body-shape descriptors — shoulder width, torso/leg ratios — confidence, metadata). **Every downstream module (Stylist, Try-On, Sizing, Shopping, Brand APIs) consumes `CanonicalHuman`** (and `TwinRef` for the visual asset), _never_ `AnnyBody`/`MakeHumanBody`/any provider output. Body models sit behind **`BodyModelProvider.estimateBody(canonicalHuman) → CanonicalBody`**, whose result is normalised back into `CanonicalHuman` + the twin asset. _Alternatives:_ let consumers read the reconstruction output directly (rejected — couples the whole platform to one model). _Why:_ the underlying reconstruction AI is evolving fast; isolating it behind a stable domain model means swapping Anny → MakeHuman → a future model (or a licensed SMPL-X) changes **nothing** downstream — the flow stays `NewModel → CanonicalHuman → Stylist`. _Trade-offs:_ a normalization layer to maintain; a versioned `CanonicalHuman` schema. _Risks:_ schema drift as new signals are added; mitigated by additive, versioned fields + `metadata.pipelineVersion`. _Migration:_ new body models implement `BodyModelProvider` and map into the existing `CanonicalHuman` — a binding change, no consumer edits.

---

## 15. What we start building first (implementation kickoff)

1. **Evolve `avatar/` → `digital-twin/`** (rename module, keep async skeleton, `MockProvider`, storage-by-key, versioning) + land the Prisma schema (§4) via `db push` when Neon is reachable.
2. **Stand up `services/twin-worker`** (FastAPI skeleton + `MockStage`s) and wire **BullMQ** dispatch from the API. Prove the boundary end-to-end with mocks before any real model.
3. **Body Analysis stage-by-stage** behind interfaces: BiRefNet → SCHP → RTMPose → Metric3D → measurement fit → **Anny** body. Each stage shippable + testable independently.
4. **Finishing stack** (xatlas → photo-projection → meshoptimizer → glTF-Transform/Draco → GLB) via Blender-as-subprocess.
5. **Guided capture mobile flow** + processing + preview.
6. Everything above is Phase 1. Face identity, 2D try-on, and the interactive 3D viewer are Phase 2 / 1.5 per §13.

> **This blueprint is frozen. Implementation can begin immediately from §15.**
