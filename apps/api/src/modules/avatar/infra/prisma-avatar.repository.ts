import { Injectable } from '@nestjs/common';
import type { Avatar as PrismaAvatar } from '@prisma/client';
import { NotFoundError } from '@persona/shared';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import type {
  Avatar,
  AvatarRepository,
  AvatarStatus,
  CreateAvatarInput,
  UpdateAvatarInput,
} from '../entities/avatar.entity';

/**
 * Prisma-backed {@link AvatarRepository} — durable persistence in Postgres.
 * A drop-in for the in-memory adapter (same port); enabling it needs only the
 * `avatars` table (`prisma db push`) and binding this class in the module.
 */
@Injectable()
export class PrismaAvatarRepository implements AvatarRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateAvatarInput): Promise<Avatar> {
    const row = await this.prisma.avatar.create({
      data: {
        userId: input.userId,
        provider: input.provider,
        version: input.version,
        heightCm: input.heightCm ?? null,
        weightKg: input.weightKg ?? null,
      },
    });
    return toAvatar(row);
  }

  async findByIdForUser(id: string, userId: string): Promise<Avatar | null> {
    const row = await this.prisma.avatar.findFirst({ where: { id, userId, deletedAt: null } });
    return row === null ? null : toAvatar(row);
  }

  async latestForUser(userId: string): Promise<Avatar | null> {
    const row = await this.prisma.avatar.findFirst({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return row === null ? null : toAvatar(row);
  }

  async listForUser(userId: string): Promise<Avatar[]> {
    const rows = await this.prisma.avatar.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toAvatar);
  }

  async update(id: string, userId: string, patch: UpdateAvatarInput): Promise<Avatar> {
    const existing = await this.prisma.avatar.findFirst({ where: { id, userId, deletedAt: null } });
    if (existing === null) throw new NotFoundError('Avatar not found');
    const row = await this.prisma.avatar.update({
      where: { id },
      data: {
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.provider !== undefined ? { provider: patch.provider } : {}),
        ...(patch.meshStorageKey !== undefined ? { meshStorageKey: patch.meshStorageKey } : {}),
        ...(patch.previewStorageKey !== undefined
          ? { previewStorageKey: patch.previewStorageKey }
          : {}),
        ...(patch.meshFormat !== undefined ? { meshFormat: patch.meshFormat } : {}),
        ...(patch.metadata !== undefined ? { metadata: patch.metadata as object } : {}),
        ...(patch.failureReason !== undefined ? { failureReason: patch.failureReason } : {}),
      },
    });
    return toAvatar(row);
  }

  async softDelete(id: string, userId: string): Promise<void> {
    const existing = await this.prisma.avatar.findFirst({ where: { id, userId, deletedAt: null } });
    if (existing === null) throw new NotFoundError('Avatar not found');
    await this.prisma.avatar.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async nextVersionForUser(userId: string): Promise<number> {
    const top = await this.prisma.avatar.findFirst({
      where: { userId },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    return (top?.version ?? 0) + 1;
  }
}

function toAvatar(row: PrismaAvatar): Avatar {
  return {
    id: row.id,
    userId: row.userId,
    provider: row.provider,
    status: row.status as AvatarStatus,
    version: row.version,
    meshStorageKey: row.meshStorageKey,
    previewStorageKey: row.previewStorageKey,
    meshFormat: row.meshFormat,
    heightCm: row.heightCm,
    weightKg: row.weightKg,
    metadata: row.metadata,
    failureReason: row.failureReason,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
