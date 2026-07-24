import { randomUUID } from 'node:crypto';
import { NotFoundError } from '@persona/shared';
import type {
  CreateImageRefInput,
  MarkUploadedInput,
  WardrobeImage,
} from '../domain/wardrobe-image.entity';
import type { WardrobeImageRepository } from '../domain/wardrobe-image.repository';

/** In-memory {@link WardrobeImageRepository} for unit tests. */
export class InMemoryWardrobeImageRepository implements WardrobeImageRepository {
  private readonly rows = new Map<string, WardrobeImage>();

  async create(input: CreateImageRefInput): Promise<WardrobeImage> {
    const row: WardrobeImage = {
      id: randomUUID(),
      userId: input.userId,
      wardrobeItemId: null,
      storageKey: input.storageKey,
      contentType: input.contentType,
      sizeBytes: null,
      width: null,
      height: null,
      isPrimary: false,
      position: null,
      status: 'pending',
      detectionMeta: null,
      createdAt: new Date(),
    };
    this.rows.set(row.id, row);
    return row;
  }

  async findByIdForUser(id: string, userId: string): Promise<WardrobeImage | null> {
    const row = this.rows.get(id);
    return row !== undefined && row.userId === userId ? row : null;
  }

  async markUploaded(id: string, userId: string, input: MarkUploadedInput): Promise<WardrobeImage> {
    const row = this.rows.get(id);
    if (row === undefined || row.userId !== userId) {
      throw new NotFoundError('Image not found');
    }
    const updated: WardrobeImage = {
      ...row,
      status: 'uploaded',
      sizeBytes: input.sizeBytes ?? row.sizeBytes,
      width: input.width ?? row.width,
      height: input.height ?? row.height,
    };
    this.rows.set(id, updated);
    return updated;
  }

  async attachToItem(
    id: string,
    userId: string,
    wardrobeItemId: string | null,
    placement?: { position?: number },
  ): Promise<WardrobeImage> {
    const row = this.rows.get(id);
    if (row === undefined || row.userId !== userId) {
      throw new NotFoundError('Image not found');
    }
    const updated: WardrobeImage = {
      ...row,
      wardrobeItemId,
      ...(placement?.position !== undefined ? { position: placement.position } : {}),
    };
    this.rows.set(id, updated);
    return updated;
  }

  async listByItem(wardrobeItemId: string, userId: string): Promise<WardrobeImage[]> {
    return [...this.rows.values()]
      .filter((r) => r.wardrobeItemId === wardrobeItemId && r.userId === userId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async setDetectionMeta(id: string, userId: string, meta: unknown): Promise<WardrobeImage> {
    const row = this.rows.get(id);
    if (row === undefined || row.userId !== userId) {
      throw new NotFoundError('Image not found');
    }
    const updated: WardrobeImage = { ...row, detectionMeta: meta, status: 'processed' };
    this.rows.set(id, updated);
    return updated;
  }
}
