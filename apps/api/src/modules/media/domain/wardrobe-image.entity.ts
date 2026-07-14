/** Lifecycle of an uploaded image reference (mirrors the Prisma enum). */
export type WardrobeImageStatus = 'pending' | 'uploaded' | 'processed' | 'failed';

/** A reference to an image stored in R2. The DB never holds bytes (ADR 0008). */
export interface WardrobeImage {
  readonly id: string;
  readonly userId: string;
  /** Linked after vision detection (Slice 3/4); null until then. */
  readonly wardrobeItemId: string | null;
  readonly storageKey: string;
  readonly contentType: string;
  readonly sizeBytes: number | null;
  readonly width: number | null;
  readonly height: number | null;
  readonly status: WardrobeImageStatus;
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
