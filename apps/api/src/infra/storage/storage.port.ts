/**
 * The object-storage boundary. Callers depend on this interface, never on the
 * S3/R2 SDK (docs/0010-security.md — "image bytes never transit the API";
 * docs/0001-foundation.md — "everything replaceable"). The R2 adapter is one
 * implementation; tests use an in-memory fake.
 *
 * The API only ever issues short-lived, single-purpose signed URLs; clients
 * PUT/GET bytes directly to storage. Object keys are namespaced per user
 * (e.g. `wardrobe/<userId>/…`) for content isolation.
 */
export interface CreateUploadUrlInput {
  /** Fully-qualified, per-user-namespaced object key. */
  readonly key: string;
  /** MIME type the client will upload. */
  readonly contentType: string;
  /** URL lifetime in seconds (default set by the implementation). */
  readonly expiresInSeconds?: number;
}

export interface PresignedUpload {
  /** The signed URL the client PUTs to. */
  readonly url: string;
  /** The object key the upload will land at (persist this as a reference). */
  readonly storageKey: string;
  /** ISO-8601 expiry of the signed URL. */
  readonly expiresAt: string;
}

/** Authoritative object metadata, read back from storage (not client-reported). */
export interface StoredObject {
  /** Actual byte length stored. */
  readonly contentLength: number;
  /** Stored MIME type, or null if the store did not record one. */
  readonly contentType: string | null;
}

export interface StoragePort {
  /** Issue a signed URL for a direct client → storage upload. */
  createUploadUrl(input: CreateUploadUrlInput): Promise<PresignedUpload>;
  /** Issue a signed URL for a direct client ← storage download. */
  createDownloadUrl(key: string, expiresInSeconds?: number): Promise<string>;
  /**
   * Read an object's raw bytes server-side, or null if absent. Client photo
   * bytes still never transit the API (they PUT/GET direct via signed URLs);
   * this is for server-derived assets — e.g. cropping one uploaded photo into
   * per-garment images.
   */
  getObject(key: string): Promise<Buffer | null>;
  /** Write bytes server-side (a derived asset such as a garment crop). */
  putObject(key: string, body: Buffer, contentType: string): Promise<void>;
  /**
   * Read an object's authoritative metadata; null if the object is absent.
   * Used to validate a client's direct upload after the fact (the presigned
   * PUT itself enforces neither size nor content type).
   */
  head(key: string): Promise<StoredObject | null>;
  /** Delete an object (used by the GDPR hard-delete cascade). */
  delete(key: string): Promise<void>;
}

/** DI token for {@link StoragePort}. */
export const STORAGE = Symbol('STORAGE');
