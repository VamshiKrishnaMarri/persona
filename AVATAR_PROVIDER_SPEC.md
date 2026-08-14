# Avatar Provider Specification

The contract **every** avatar provider — current (Hunyuan3D, InstantMesh, TRELLIS,
TripoSR) and future — must satisfy. The application depends on the **Avatar Engine**,
never on a model; providers are interchangeable because they all obey this spec and
produce an identical result object. Implementation: `services/twin-worker/avatar_engine/`.

## Principles

- **Uniform output.** Regardless of provider, the engine returns the same
  `AvatarResult` shape (below). Swapping providers changes nothing downstream.
- **Config-driven selection.** The default provider is set by `AVATAR_PROVIDER`; a
  model swap is a config change, never a code change.
- **Graceful degradation.** A provider that can't run here reports it (never crashes);
  the engine degrades to `mock` (a real placeholder GLB) when allowed.
- **Providers do the model work; the engine owns cross-cutting concerns** — selection,
  timing, GPU measurement, error wrapping. Providers stay simple.
- **Avatar is a pure output of CanonicalHuman.** Providers read what CanonicalHuman
  established (identity, pose) and render geometry from the subject image it references
  — they never reconstruct or re-measure the body.

## Interface (`AvatarProvider`)

```
name: str            # unique slug, e.g. "hunyuan3d"
model_version: str   # e.g. "tencent/Hunyuan3D-2"

availability() -> Availability          # can it run here? (deps + weights + device)
load() -> None                          # lazy, once; cache the model on self
generate(input, workdir) -> ProviderOutput
unload() -> None                        # optional; release GPU memory
```

Heavy imports (torch, model libs) MUST stay **inside** these methods so importing a
provider never requires the GPU stack.

## Lifecycle (driven by the engine)

1. **Select** — engine picks the configured/default provider.
2. **Validate** — `availability()`; if not OK → degrade to `mock` (or raise
   `ProviderUnavailable` when fallback is disabled).
3. **Initialize** — `load()` once (weights → device). Load failure → `ProviderError`.
4. **Generate** — `generate(input, workdir)` runs inference + exports the GLB.
5. **Measure** — engine wraps the call with wall-clock + peak GPU.
6. **Assemble** — engine builds the uniform `AvatarResult`.

## Input (`AvatarInput`)

| Field | Meaning |
|---|---|
| `canonical_human` | the source-of-truth body profile (identity, pose, measurements) |
| `subject_image_path` | the consented/segmented subject RGB the model renders from |
| `options` | provider-agnostic knobs (seed, quality, texture, output size) |

## Output — `ProviderOutput` (what a provider returns) → `AvatarResult` (uniform)

The provider returns `ProviderOutput`; the engine stamps identity + timing + GPU and
returns `AvatarResult`. **Every provider yields all of these fields:**

| Field | Source | Notes |
|---|---|---|
| `glb_path` | provider | required; must exist (engine validates) |
| `preview_path` | provider | optional render; `None` + warning if unavailable |
| `thumbnail_path` | provider | optional; best-effort |
| `provider_name` | engine | which provider ran |
| `model_version` | provider/engine | exact weights/version |
| `generation_time_s` | **engine** | measured uniformly |
| `gpu_memory_gb` | **engine** | peak CUDA, or `None` off-GPU |
| `warnings` | both | non-fatal issues (degradation, missing thumbnail) |
| `metadata` | provider | provider-specific detail |

## Export

- Providers export a **single `.glb`** (binary glTF) into `workdir` — the portable
  avatar asset. Textures embedded where the model supports it.
- Thumbnails/previews are best-effort via `_gpu.render_thumbnail` (trimesh offscreen);
  when the renderer is absent, return `None` and add a warning — never fail generation.

## Benchmarking

Every provider is benchmarked on Lightning AI and recorded in `BENCHMARK_RESULTS.md`
(append-only) and summarized in `MODEL_REGISTRY.md`: runtime, peak VRAM, GPU type,
identity-preservation score, visual-quality score, commercial license, notes. The
engine already captures `generation_time_s` + `gpu_memory_gb` on every call.

## Error handling

| Situation | Behavior |
|---|---|
| deps/weights/GPU absent | `availability()` returns `ok=False, reason` → engine degrades to mock (or raises `ProviderUnavailable`) |
| model load fails | engine raises `ProviderError` (wrapped) |
| inference fails | provider raises `ProviderError`; engine surfaces it |
| unexpected exception | engine wraps as `ProviderError` — never a raw crash |
| no/invalid GLB produced | engine raises `ProviderError` |

## Adding a new provider (checklist)

1. Implement `AvatarProvider` in `avatar_engine/providers/<name>.py` (lazy imports, real
   `availability()`, `generate()` exporting a GLB).
2. Register it in `avatar_engine/providers/__init__.py::default_providers()`.
3. Add a row to `MODEL_REGISTRY.md`; validate on Lightning AI; append to `BENCHMARK_RESULTS.md`.
4. No application changes — selection is config-driven. That's the whole point.
