/** Lifecycle of an uploaded image reference (mirrors the Prisma enum). */
export type WardrobeImageStatus = 'pending' | 'uploaded' | 'processed' | 'failed';

/** A reference to an image stored in R2. The DB never holds bytes (ADR 0008). */
export interface WardrobeImage {
  readonly id: string;
  readonly userId: string;
  /** Linked to a wardrobe item once attached (Slice 3); null until then. */
  readonly wardrobeItemId: string | null;
  readonly storageKey: string;
  readonly contentType: string;
  readonly sizeBytes: number | null;
  readonly width: number | null;
  readonly height: number | null;
  /** True for the item's cover image. */
  readonly isPrimary: boolean;
  /** Client-defined ordering within an item's gallery; null if unset. */
  readonly position: number | null;
  readonly status: WardrobeImageStatus;
  /**
   * Structured analysis record: the Detection Report, quality verdict, and AI
   * provenance (never the raw provider blob — ADR 0011). Null until analyzed.
   */
  readonly detectionMeta: unknown;
  readonly createdAt: Date;
}

/** Input to create a reference at upload time (status starts `pending`). */
export interface CreateImageRefInput {
  readonly userId: string;
  readonly storageKey: string;
  readonly contentType: string;
}

/** Optional dimensions/size reported when the client confirms the upload. */
export interface MarkUploadedInput {
  readonly sizeBytes?: number;
  readonly width?: number;
  readonly height?: number;
}
