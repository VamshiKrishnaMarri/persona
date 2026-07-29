/**
 * The provider-agnostic avatar-generation boundary — the same pattern as
 * `IAiGateway` and `GarmentDetectionProvider`. Everything Persona knows about
 * avatar generation is this interface; a provider (Hunyuan3D, InstantMesh,
 * TRELLIS, Tripo, a mock, …) is selected by configuration and bound via DI.
 * Provider-specific transport, auth, and polling stay INSIDE the provider and
 * are never exposed. Swapping providers changes a binding, not business logic.
 */

/**
 * Normalised input every provider receives. Only the front image is required —
 * single-photo generation is the default. `sideImage` (depth) and `heightCm`
 * (true scale) are optional refinements; a provider must cope without them.
 */
export interface AvatarGenerationRequest {
  readonly userId: string;
  /** Preprocessed front-view image bytes (background removed, pose-normalised). */
  readonly frontImage: Buffer;
  /** Optional preprocessed side-view image bytes (better depth when present). */
  readonly sideImage?: Buffer;
  /** Optional real height in cm (for an accurately-scaled mesh). */
  readonly heightCm?: number;
  readonly weightKg?: number;
}

/** Normalised output: a GLB mesh + a preview image + opaque provenance. */
export interface AvatarGenerationResult {
  /** The 3D mesh as a binary glTF (GLB). */
  readonly meshGlb: Buffer;
  /** A preview raster (PNG) for lists/cards before the 3D viewer loads. */
  readonly previewPng: Buffer;
  /** Mesh container format — 'glb' today. */
  readonly format: string;
  /** Provider/version + any diagnostics. Never raw provider blobs. */
  readonly metadata: Record<string, unknown>;
}

export interface AvatarProvider {
  /** Stable id for provenance ('mock', 'hunyuan', 'instantmesh', …). */
  readonly name: string;
  generateAvatar(input: AvatarGenerationRequest): Promise<AvatarGenerationResult>;
}

/** DI token for the active {@link AvatarProvider} (config-selected). */
export const AVATAR_PROVIDER = Symbol('AVATAR_PROVIDER');

/**
 * A provider failure the pipeline should treat as EXPECTED (provider down,
 * timeout, rate-limited, low confidence). The job records `failed` with the
 * reason — never a 500. Providers throw this instead of leaking transport errors.
 */
export class AvatarProviderError extends Error {
  constructor(
    message: string,
    readonly reason:
      | 'unavailable'
      | 'timeout'
      | 'rate_limited'
      | 'low_confidence'
      | 'invalid_input' = 'unavailable',
  ) {
    super(message);
    this.name = 'AvatarProviderError';
  }
}
