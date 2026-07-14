import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@persona/shared';
import { STORAGE } from '../../infra/storage/storage.port';
import type { StoragePort } from '../../infra/storage/storage.port';
import {
  IMAGE_EXTENSION,
  isAllowedImageContentType,
  ALLOWED_IMAGE_CONTENT_TYPES,
} from './allowed-content-types';
import type { MarkUploadedInput, WardrobeImage } from './domain/wardrobe-image.entity';
import { WARDROBE_IMAGE_REPOSITORY } from './domain/wardrobe-image.repository';
import type { WardrobeImageRepository } from './domain/wardrobe-image.repository';

/** What the client needs to upload bytes directly to storage. */
export interface UploadTicket {
  readonly imageId: string;
  readonly uploadUrl: string;
  readonly storageKey: string;
  readonly expiresAt: string;
}

/**
 * Issues signed upload/download URLs and tracks {@link WardrobeImage} references
 * (ADR 0008). Framework-thin: it depends only on the {@link StoragePort} and the
 * repository port. It does NOT interpret image content (that is the AI Gateway's
 * vision capability, Slice 4) and does NOT depend on the Wardrobe module.
 */
@Injectable()
export class MediaService {
  constructor(
    @Inject(STORAGE) private readonly storage: StoragePort,
    @Inject(WARDROBE_IMAGE_REPOSITORY) private readonly images: WardrobeImageRepository,
  ) {}

  /** Create a pending image reference and a signed URL to PUT the bytes to R2. */
  async createUpload(userId: string, contentType: string): Promise<UploadTicket> {
    if (!isAllowedImageContentType(contentType)) {
      throw new ValidationError('Unsupported image content type.', {
        contentType,
        allowed: ALLOWED_IMAGE_CONTENT_TYPES,
      });
    }
    // Per-user namespaced key (docs/0010-security.md); server-generated, never client-supplied.
    const storageKey = `wardrobe/${userId}/${randomUUID()}.${IMAGE_EXTENSION[contentType]}`;
    const image = await this.images.create({ userId, storageKey, contentType });
    const presigned = await this.storage.createUploadUrl({ key: storageKey, contentType });
    return {
      imageId: image.id,
      uploadUrl: presigned.url,
      storageKey: presigned.storageKey,
      expiresAt: presigned.expiresAt,
    };
  }

  /** Confirm the client finished uploading; records optional dimensions. */
  completeUpload(
    userId: string,
    imageId: string,
    input: MarkUploadedInput,
  ): Promise<WardrobeImage> {
    return this.images.markUploaded(imageId, userId, input);
  }

  /** Issue a short-lived signed URL to GET an owned image's bytes from R2. */
  async getDownloadUrl(userId: string, imageId: string): Promise<{ url: string }> {
    const image = await this.images.findByIdForUser(imageId, userId);
    if (image === null) {
      throw new NotFoundError('Image not found');
    }
    const url = await this.storage.createDownloadUrl(image.storageKey);
    return { url };
  }
}
