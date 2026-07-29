import type { AvatarStatus } from '@persona/types';

export type { AvatarStatus };

/**
 * A persistent 3D avatar (digital twin). Provider-agnostic: `provider` +
 * `version` record which backend produced this mesh, so nothing downstream
 * depends on a specific generator. Assets are R2 object keys (never bytes).
 */
export interface Avatar {
  readonly id: string;
  readonly userId: string;
  readonly provider: string;
  readonly status: AvatarStatus;
  readonly version: number;
  readonly meshStorageKey: string | null;
  readonly previewStorageKey: string | null;
  readonly meshFormat: string;
  readonly heightCm: number | null;
  readonly weightKg: number | null;
  readonly metadata: unknown;
  readonly failureReason: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/** Attributes captured when a generation job is created (status starts `queued`). */
export interface CreateAvatarInput {
  readonly userId: string;
  readonly provider: string;
  readonly version: number;
  readonly heightCm?: number;
  readonly weightKg?: number;
}

/** Mutable fields as the pipeline advances the job. `undefined` leaves a field. */
export interface UpdateAvatarInput {
  readonly status?: AvatarStatus;
  readonly provider?: string;
  readonly meshStorageKey?: string | null;
  readonly previewStorageKey?: string | null;
  readonly meshFormat?: string;
  readonly metadata?: unknown;
  readonly failureReason?: string | null;
}

/**
 * Persistence port for {@link Avatar} (ADR 0006). User-scoped; reads exclude
 * soft-deleted rows. Two adapters implement it — Prisma (durable) and in-memory
 * (tests / offline) — so persistence is swappable with no business-logic change.
 */
export interface AvatarRepository {
  create(input: CreateAvatarInput): Promise<Avatar>;
  findByIdForUser(id: string, userId: string): Promise<Avatar | null>;
  /** The user's most recent (non-deleted) avatar, or null. */
  latestForUser(userId: string): Promise<Avatar | null>;
  listForUser(userId: string): Promise<Avatar[]>;
  update(id: string, userId: string, patch: UpdateAvatarInput): Promise<Avatar>;
  softDelete(id: string, userId: string): Promise<void>;
  /** Next monotonic version for the user (supports versioning / regenerate). */
  nextVersionForUser(userId: string): Promise<number>;
}

/** DI token for {@link AvatarRepository}. */
export const AVATAR_REPOSITORY = Symbol('AVATAR_REPOSITORY');
