import { randomUUID } from 'node:crypto';
import { NotFoundError } from '@persona/shared';
import type {
  Avatar,
  AvatarRepository,
  CreateAvatarInput,
  UpdateAvatarInput,
} from '../entities/avatar.entity';

/**
 * In-memory {@link AvatarRepository}. Used by tests and as the current default
 * binding (durable Prisma adapter drops in with no business-logic change). Reads
 * are user-scoped and exclude soft-deleted rows.
 */
export class InMemoryAvatarRepository implements AvatarRepository {
  private readonly rows = new Map<string, Avatar>();

  async create(input: CreateAvatarInput): Promise<Avatar> {
    const now = new Date();
    const row: Avatar = {
      id: randomUUID(),
      userId: input.userId,
      provider: input.provider,
      status: 'queued',
      version: input.version,
      meshStorageKey: null,
      previewStorageKey: null,
      meshFormat: 'glb',
      heightCm: input.heightCm ?? null,
      weightKg: input.weightKg ?? null,
      metadata: null,
      failureReason: null,
      createdAt: now,
      updatedAt: now,
    };
    this.rows.set(row.id, row);
    return row;
  }

  private live(userId: string): Avatar[] {
    return [...this.rows.values()]
      .filter((r) => r.userId === userId && !this.deleted.has(r.id))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  private readonly deleted = new Set<string>();

  async findByIdForUser(id: string, userId: string): Promise<Avatar | null> {
    const row = this.rows.get(id);
    return row !== undefined && row.userId === userId && !this.deleted.has(id) ? row : null;
  }

  async latestForUser(userId: string): Promise<Avatar | null> {
    return this.live(userId)[0] ?? null;
  }

  async listForUser(userId: string): Promise<Avatar[]> {
    return this.live(userId);
  }

  async update(id: string, userId: string, patch: UpdateAvatarInput): Promise<Avatar> {
    const row = await this.findByIdForUser(id, userId);
    if (row === null) throw new NotFoundError('Avatar not found');
    const updated: Avatar = {
      ...row,
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.provider !== undefined ? { provider: patch.provider } : {}),
      ...(patch.meshStorageKey !== undefined ? { meshStorageKey: patch.meshStorageKey } : {}),
      ...(patch.previewStorageKey !== undefined
        ? { previewStorageKey: patch.previewStorageKey }
        : {}),
      ...(patch.meshFormat !== undefined ? { meshFormat: patch.meshFormat } : {}),
      ...(patch.metadata !== undefined ? { metadata: patch.metadata } : {}),
      ...(patch.failureReason !== undefined ? { failureReason: patch.failureReason } : {}),
      updatedAt: new Date(),
    };
    this.rows.set(id, updated);
    return updated;
  }

  async softDelete(id: string, userId: string): Promise<void> {
    const row = await this.findByIdForUser(id, userId);
    if (row === null) throw new NotFoundError('Avatar not found');
    this.deleted.add(id);
  }

  async nextVersionForUser(userId: string): Promise<number> {
    const all = [...this.rows.values()].filter((r) => r.userId === userId);
    return all.reduce((max, r) => Math.max(max, r.version), 0) + 1;
  }
}
