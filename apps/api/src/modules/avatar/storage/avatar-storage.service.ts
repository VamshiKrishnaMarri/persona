import { Inject, Injectable } from '@nestjs/common';
import { STORAGE } from '../../../infra/storage/storage.port';
import type { StoragePort } from '../../../infra/storage/storage.port';
import type { Avatar } from '../entities/avatar.entity';

/** The assets a generation produced, ready to persist. */
export interface AvatarAssets {
  readonly meshGlb: Buffer;
  readonly previewPng: Buffer;
  readonly thumbnailPng?: Buffer;
  readonly format: string;
}

/**
 * Persists + serves avatar assets through the {@link StoragePort} (R2). The DB
 * holds only object keys; bytes live in storage. Keys are per-user + versioned
 * so regenerations and multiple avatars never collide. Also removes the
 * temporary source photos once generation is done (they are inputs, not assets).
 */
@Injectable()
export class AvatarStorageService {
  constructor(@Inject(STORAGE) private readonly storage: StoragePort) {}

  /** Store the GLB + preview for an avatar version; returns the object keys. */
  async store(
    userId: string,
    avatarId: string,
    version: number,
    assets: AvatarAssets,
  ): Promise<{
    meshStorageKey: string;
    previewStorageKey: string;
    thumbnailStorageKey: string | null;
  }> {
    const base = `avatars/${userId}/${avatarId}`;
    const meshStorageKey = `${base}/model-v${String(version)}.${assets.format}`;
    const previewStorageKey = `${base}/preview-v${String(version)}.png`;
    const thumbnailStorageKey =
      assets.thumbnailPng !== undefined ? `${base}/thumb-v${String(version)}.png` : null;
    await Promise.all([
      this.storage.putObject(meshStorageKey, assets.meshGlb, 'model/gltf-binary'),
      this.storage.putObject(previewStorageKey, assets.previewPng, 'image/png'),
      thumbnailStorageKey !== null && assets.thumbnailPng !== undefined
        ? this.storage.putObject(thumbnailStorageKey, assets.thumbnailPng, 'image/png')
        : Promise.resolve(),
    ]);
    return { meshStorageKey, previewStorageKey, thumbnailStorageKey };
  }

  /** Sign a single stored key (e.g. a thumbnail held in version metadata). */
  async signOne(key: string | null): Promise<string | null> {
    return key === null ? null : this.storage.createDownloadUrl(key);
  }

  /** Short-lived signed URLs for a stored avatar (null while keys are unset). */
  async signedUrls(avatar: Avatar): Promise<{ meshUrl: string | null; previewUrl: string | null }> {
    const [meshUrl, previewUrl] = await Promise.all([
      avatar.meshStorageKey !== null
        ? this.storage.createDownloadUrl(avatar.meshStorageKey)
        : Promise.resolve(null),
      avatar.previewStorageKey !== null
        ? this.storage.createDownloadUrl(avatar.previewStorageKey)
        : Promise.resolve(null),
    ]);
    return { meshUrl, previewUrl };
  }

  /** Delete an avatar's stored assets (best-effort; used on delete). */
  async deleteAssets(avatar: Avatar): Promise<void> {
    await Promise.all(
      [avatar.meshStorageKey, avatar.previewStorageKey]
        .filter((k): k is string => k !== null)
        .map((k) => this.storage.delete(k).catch(() => undefined)),
    );
  }

  /** Delete temporary source photos (inputs, not assets) — best-effort. */
  async deleteSources(storageKeys: string[]): Promise<void> {
    await Promise.all(storageKeys.map((k) => this.storage.delete(k).catch(() => undefined)));
  }
}
