import type { CreateUploadUrlInput, PresignedUpload, StoragePort } from './storage.port';

/**
 * In-memory {@link StoragePort} for unit tests. Returns deterministic fake URLs
 * and records which keys were "uploaded"/deleted so tests can assert on them.
 */
export class InMemoryStorage implements StoragePort {
  /** Keys for which an upload URL was issued. */
  readonly issued = new Set<string>();
  /** Keys that were deleted. */
  readonly deleted = new Set<string>();

  async createUploadUrl(input: CreateUploadUrlInput): Promise<PresignedUpload> {
    this.issued.add(input.key);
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

  async delete(key: string): Promise<void> {
    this.issued.delete(key);
    this.deleted.add(key);
  }
}
