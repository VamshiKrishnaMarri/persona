import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { WardrobeImage as PrismaWardrobeImage } from '@prisma/client';
import { NotFoundError } from '@persona/shared';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import type {
  CreateImageRefInput,
  MarkUploadedInput,
  WardrobeImage,
} from '../domain/wardrobe-image.entity';
import type { WardrobeImageRepository } from '../domain/wardrobe-image.repository';

/** Prisma-backed {@link WardrobeImageRepository}. */
@Injectable()
export class PrismaWardrobeImageRepository implements WardrobeImageRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateImageRefInput): Promise<WardrobeImage> {
    const row = await this.prisma.wardrobeImage.create({
      data: { userId: input.userId, storageKey: input.storageKey, contentType: input.contentType },
    });
    return toImage(row);
  }

  async findByIdForUser(id: string, userId: string): Promise<WardrobeImage | null> {
    const row = await this.prisma.wardrobeImage.findFirst({
      where: { id, userId, deletedAt: null },
    });
    return row === null ? null : toImage(row);
  }

  async markUploaded(id: string, userId: string, input: MarkUploadedInput): Promise<WardrobeImage> {
    // Scope by userId first (ownership), then update by the unique id.
    const existing = await this.prisma.wardrobeImage.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (existing === null) {
      throw new NotFoundError('Image not found');
    }
    const row = await this.prisma.wardrobeImage.update({
      where: { id },
      data: {
        status: 'uploaded',
        sizeBytes: input.sizeBytes ?? null,
        width: input.width ?? null,
        height: input.height ?? null,
      },
    });
    return toImage(row);
  }

  async attachToItem(
    id: string,
    userId: string,
    wardrobeItemId: string | null,
    placement?: { position?: number },
  ): Promise<WardrobeImage> {
    const existing = await this.prisma.wardrobeImage.findFirst({
      where: { id, userId, deletedAt: null },
      select: { id: true },
    });
    if (existing === null) {
      throw new NotFoundError('Image not found');
    }
    const row = await this.prisma.wardrobeImage.update({
      where: { id },
      data: {
        wardrobeItemId,
        ...(placement?.position !== undefined ? { position: placement.position } : {}),
      },
    });
    return toImage(row);
  }

  async listByItem(wardrobeItemId: string, userId: string): Promise<WardrobeImage[]> {
    const rows = await this.prisma.wardrobeImage.findMany({
      where: { wardrobeItemId, userId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toImage);
  }

  async setDetectionMeta(id: string, userId: string, meta: unknown): Promise<WardrobeImage> {
    const existing = await this.prisma.wardrobeImage.findFirst({
      where: { id, userId, deletedAt: null },
      select: { id: true },
    });
    if (existing === null) {
      throw new NotFoundError('Image not found');
    }
    const row = await this.prisma.wardrobeImage.update({
      where: { id },
      data: { detectionMeta: meta as Prisma.InputJsonValue, status: 'processed' },
    });
    return toImage(row);
  }
}

function toImage(row: PrismaWardrobeImage): WardrobeImage {
  return {
    id: row.id,
    userId: row.userId,
    wardrobeItemId: row.wardrobeItemId,
    storageKey: row.storageKey,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    width: row.width,
    height: row.height,
    isPrimary: row.isPrimary,
    position: row.position,
    status: row.status,
    detectionMeta: row.detectionMeta ?? null,
    createdAt: row.createdAt,
  };
}
