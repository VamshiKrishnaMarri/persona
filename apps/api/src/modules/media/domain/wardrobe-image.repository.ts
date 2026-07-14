import type {
  CreateImageRefInput,
  MarkUploadedInput,
  WardrobeImage,
} from './wardrobe-image.entity';

/**
 * Persistence port for {@link WardrobeImage} (ADR 0006/0008). All reads/writes
 * are scoped by `userId` so a caller can only ever touch its own images
 * (per-user ownership, docs/0010-security.md). Reads exclude soft-deleted rows.
 */
export interface WardrobeImageRepository {
  create(input: CreateImageRefInput): Promise<WardrobeImage>;
  findByIdForUser(id: string, userId: string): Promise<WardrobeImage | null>;
  /** Mark an owned image `uploaded`; throws `NotFoundError` if not owned/missing. */
  markUploaded(id: string, userId: string, input: MarkUploadedInput): Promise<WardrobeImage>;
}

/** DI token for {@link WardrobeImageRepository}. */
export const WARDROBE_IMAGE_REPOSITORY = Symbol('WARDROBE_IMAGE_REPOSITORY');
