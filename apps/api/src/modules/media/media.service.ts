import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@persona/shared';
import { STORAGE } from '../../infra/storage/storage.port';
import type { StoragePort } from '../../infra/storage/storage.port';
import {
  IMAGE_EXTENSION,
  isAllowedImageContentType,
  ALLOWED_IMAGE_CONTENT_TYPES,
  MAX_UPLOAD_BYTES,
  type AllowedImageContentType,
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

  /**
   * Confirm the client finished uploading. Because a presigned PUT enforces
   * neither size nor content type, the server reads the object back from
   * storage (HEAD) and validates it: absent bytes, oversized objects, or a
   * content type that does not match what was requested are rejected (and the
   * bad object deleted). Size is taken from storage, not the client (TECH_DEBT
   * P1-4). Client-reported dimensions are advisory metadata only.
   */
  async completeUpload(
    userId: string,
    imageId: string,
    input: MarkUploadedInput,
  ): Promise<WardrobeImage> {
    const image = await this.images.findByIdForUser(imageId, userId);
    if (image === null) {
      throw new NotFoundError('Image not found');
    }

    const object = await this.storage.head(image.storageKey);
    if (object === null) {
      throw new ValidationError('Upload not found in storage; the bytes were never received.');
    }
    if (object.contentLength > MAX_UPLOAD_BYTES) {
      await this.storage.delete(image.storageKey);
      throw new ValidationError('Uploaded file exceeds the maximum allowed size.', {
        sizeBytes: object.contentLength,
        maxBytes: MAX_UPLOAD_BYTES,
      });
    }
    if (object.contentType !== null && object.contentType !== image.contentType) {
      await this.storage.delete(image.storageKey);
      throw new ValidationError('Uploaded content type does not match the requested type.', {
        expected: image.contentType,
        actual: object.contentType,
      });
    }

    return this.images.markUploaded(imageId, userId, {
      sizeBytes: object.contentLength, // authoritative, read from storage
      width: input.width,
      height: input.height,
    });
  }

  /**
   * Store a server-derived image (e.g. a per-garment crop) and return its
   * reference, already marked uploaded. The bytes are written server-side via
   * the storage port — this is the one path where image bytes legitimately
   * transit the API (deriving assets), unlike the direct client upload path.
   */
  async storeDerivedImage(
    userId: string,
    input: { bytes: Buffer; contentType: AllowedImageContentType; width?: number; height?: number },
  ): Promise<WardrobeImage> {
    const storageKey = `wardrobe/${userId}/${randomUUID()}.${IMAGE_EXTENSION[input.contentType]}`;
    await this.storage.putObject(storageKey, input.bytes, input.contentType);
    const image = await this.images.create({ userId, storageKey, contentType: input.contentType });
    return this.images.markUploaded(image.id, userId, {
      sizeBytes: input.bytes.length,
      width: input.width,
      height: input.height,
    });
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

  /** Read an owned image reference (used by the analysis pipeline). */
  async getImage(userId: string, imageId: string): Promise<WardrobeImage> {
    const image = await this.images.findByIdForUser(imageId, userId);
    if (image === null) {
      throw new NotFoundError('Image not found');
    }
    return image;
  }

  /**
   * Persist the structured analysis record on an owned image (Detection Report +
   * quality + provenance — never raw provider output, ADR 0011).
   */
  recordDetection(userId: string, imageId: string, meta: unknown): Promise<WardrobeImage> {
    return this.images.setDetectionMeta(imageId, userId, meta);
  }
}
