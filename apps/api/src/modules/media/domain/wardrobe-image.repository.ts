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
  /**
   * Attach an owned image to a wardrobe item (or detach with `null`). This is
   * the one write the Wardrobe module drives on a Media-owned row (the link
   * lives on `WardrobeImage`). Optional `placement` sets the display `position`
   * at the same time. Throws `NotFoundError` if not owned/missing.
   */
  attachToItem(
    id: string,
    userId: string,
    wardrobeItemId: string | null,
    placement?: { position?: number },
  ): Promise<WardrobeImage>;
  /** List an item's images, oldest first, for the owning user. */
  listByItem(wardrobeItemId: string, userId: string): Promise<WardrobeImage[]>;
  /**
   * Store the structured analysis record (Detection Report + quality +
   * provenance) and mark the image `processed`. Never the raw provider blob
   * (ADR 0011). Throws `NotFoundError` if not owned/missing.
   */
  setDetectionMeta(id: string, userId: string, meta: unknown): Promise<WardrobeImage>;
}

/** DI token for {@link WardrobeImageRepository}. */
export const WARDROBE_IMAGE_REPOSITORY = Symbol('WARDROBE_IMAGE_REPOSITORY');
