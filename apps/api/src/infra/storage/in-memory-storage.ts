import type {
  CreateUploadUrlInput,
  PresignedUpload,
  StoragePort,
  StoredObject,
} from './storage.port';

/**
 * In-memory {@link StoragePort} for unit tests. Returns deterministic fake URLs
 * and records which keys were "uploaded"/deleted so tests can assert on them.
 *
 * A presigned PUT is a direct client → storage transfer the API never sees, so
 * tests explicitly model "the client uploaded" via {@link simulateUpload}; only
 * then does {@link head} report the object as present.
 */
export class InMemoryStorage implements StoragePort {
  /** Keys for which an upload URL was issued. */
  readonly issued = new Set<string>();
  /** Keys that were deleted. */
  readonly deleted = new Set<string>();
  /** Content type declared when the upload URL was issued, per key. */
  private readonly declared = new Map<string, string>();
  /** Objects "uploaded" by a client (populated via {@link simulateUpload}). */
  private readonly objects = new Map<string, StoredObject>();
  /** Raw bytes written server-side via {@link putObject}, per key. */
  private readonly bytes = new Map<string, Buffer>();

  async createUploadUrl(input: CreateUploadUrlInput): Promise<PresignedUpload> {
    this.issued.add(input.key);
    this.declared.set(input.key, input.contentType);
    const expiresIn = input.expiresInSeconds ?? 300;
    return {
      url: `memory://upload/${input.key}`,
      storageKey: input.key,
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    };
  }

  async createDownloadUrl(key: string): Promise<string> {
    return `memory://download/${key}`;
  }

  async head(key: string): Promise<StoredObject | null> {
    return this.objects.get(key) ?? null;
  }

  async getObject(key: string): Promise<Buffer | null> {
    return this.bytes.get(key) ?? null;
  }

  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    this.bytes.set(key, body);
    this.objects.set(key, { contentLength: body.length, contentType });
  }

  async delete(key: string): Promise<void> {
    this.issued.delete(key);
    this.objects.delete(key);
    this.bytes.delete(key);
    this.deleted.add(key);
  }

  /**
   * Test helper: model a client having PUT bytes to `key`. Defaults to a small
   * object whose content type matches the one declared at upload-URL time;
   * override to exercise oversized or content-type-mismatch rejection.
   */
  simulateUpload(key: string, overrides: Partial<StoredObject> = {}): void {
    this.objects.set(key, {
      contentLength: overrides.contentLength ?? 1024,
      contentType: overrides.contentType ?? this.declared.get(key) ?? 'application/octet-stream',
    });
  }
}
