/**
 * 3D Avatar (Digital Twin) vocabulary.
 *
 * A persistent, provider-agnostic 3D avatar generated from guided photos. The
 * app references an avatar through these shapes only — never a generation
 * provider's SDK — so the backend behind it (Hunyuan3D, InstantMesh, TRELLIS,
 * Tripo, …) can change without touching the client. Assets are a GLB mesh + a
 * preview PNG, delivered as short-lived signed URLs.
 */

/** Lifecycle of an avatar generation job; the client polls until terminal. */
export const AVATAR_STATUSES = ['queued', 'processing', 'ready', 'failed'] as const;
export type AvatarStatus = (typeof AVATAR_STATUSES)[number];

/**
 * Request to generate an avatar. Only a single full-length photo is required;
 * `heightCm` (for true scale/sizing) and a `sideImageId` (for depth accuracy)
 * are optional refinements — the AI generates from one photo alone.
 */
export interface CreateAvatarRequest {
  /** Uploaded (temporary) full-length front photo id — the only requirement. */
  readonly frontImageId: string;
  /** Optional: real height in cm, for an accurately-scaled (sizing-ready) twin. */
  readonly heightCm?: number;
  readonly weightKg?: number;
  /** Optional: a side photo for better body depth. */
  readonly sideImageId?: string;
}

/**
 * Client-facing avatar projection. `meshUrl`/`previewUrl` are signed and null
 * until the job reaches `ready`. `failureReason` is set only when `failed`.
 */
export interface AvatarView {
  readonly id: string;
  readonly provider: string;
  readonly status: AvatarStatus;
  readonly version: number;
  readonly meshUrl: string | null;
  readonly previewUrl: string | null;
  readonly meshFormat: string;
  readonly failureReason: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}
