import { randomUUID } from 'node:crypto';
import { NotFoundError } from '@persona/shared';
import type {
  CreateWardrobeItemInput,
  ListWardrobeItemsFilter,
  UpdateWardrobeItemInput,
  WardrobeItem,
  WardrobeItemPage,
} from '../domain/wardrobe-item.entity';
import type { WardrobeItemRepository } from '../domain/wardrobe-item.repository';

/** In-memory {@link WardrobeItemRepository} for unit/integration tests. */
export class InMemoryWardrobeItemRepository implements WardrobeItemRepository {
  private readonly rows = new Map<string, WardrobeItem>();
  private readonly deleted = new Set<string>();

  async create(input: CreateWardrobeItemInput): Promise<WardrobeItem> {
    const now = new Date();
    const row: WardrobeItem = {
      id: randomUUID(),
      userId: input.userId,
      name: input.name ?? null,
      category: input.category,
      subcategory: input.subcategory ?? null,
      brand: input.brand ?? null,
      size: input.size ?? null,
      pattern: input.pattern ?? null,
      formality: input.formality ?? null,
      condition: input.condition ?? null,
      primaryColorFamily: input.primaryColorFamily ?? null,
      colors: [...(input.colors ?? [])],
      materials: [...(input.materials ?? [])],
      seasons: [...(input.seasons ?? [])],
      occasions: [...(input.occasions ?? [])],
      isFavorite: input.isFavorite ?? false,
      status: 'active',
      provenance: input.provenance ?? 'owned',
      wearCount: 0,
      lastWornAt: null,
      aiMetadata: null,
      createdAt: now,
      updatedAt: now,
    };
    this.rows.set(row.id, row);
    return row;
  }

  async findByIdForUser(id: string, userId: string): Promise<WardrobeItem | null> {
    const row = this.rows.get(id);
    return row !== undefined && row.userId === userId && !this.deleted.has(id) ? row : null;
  }

  async list(userId: string, filter: ListWardrobeItemsFilter): Promise<WardrobeItemPage> {
    let all = [...this.rows.values()].filter((r) => r.userId === userId && !this.deleted.has(r.id));
    if (filter.category !== undefined) all = all.filter((r) => r.category === filter.category);
    if (filter.status !== undefined) all = all.filter((r) => r.status === filter.status);
    if (filter.isFavorite !== undefined)
      all = all.filter((r) => r.isFavorite === filter.isFavorite);
    all.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const total = all.length;
    const items = all.slice(filter.offset, filter.offset + filter.limit);
    return { items, total };
  }

  async update(id: string, userId: string, patch: UpdateWardrobeItemInput): Promise<WardrobeItem> {
    const row = this.mustOwn(id, userId);
    const pick = <T>(next: T | undefined, current: T): T => (next !== undefined ? next : current);
    const updated: WardrobeItem = {
      ...row,
      name: pick(patch.name, row.name),
      category: pick(patch.category, row.category),
      subcategory: pick(patch.subcategory, row.subcategory),
      brand: pick(patch.brand, row.brand),
      size: pick(patch.size, row.size),
      pattern: pick(patch.pattern, row.pattern),
      formality: pick(patch.formality, row.formality),
      condition: pick(patch.condition, row.condition),
      primaryColorFamily: pick(patch.primaryColorFamily, row.primaryColorFamily),
      colors: patch.colors !== undefined ? [...patch.colors] : row.colors,
      materials: patch.materials !== undefined ? [...patch.materials] : row.materials,
      seasons: patch.seasons !== undefined ? [...patch.seasons] : row.seasons,
      occasions: patch.occasions !== undefined ? [...patch.occasions] : row.occasions,
      isFavorite: pick(patch.isFavorite, row.isFavorite),
      status: pick(patch.status, row.status),
      provenance: pick(patch.provenance, row.provenance),
      updatedAt: new Date(),
    };
    this.rows.set(id, updated);
    return updated;
  }

  async softDelete(id: string, userId: string): Promise<void> {
    this.mustOwn(id, userId);
    this.deleted.add(id);
  }

  async setAiMetadata(id: string, userId: string, aiMetadata: unknown): Promise<WardrobeItem> {
    const row = this.mustOwn(id, userId);
    const updated: WardrobeItem = { ...row, aiMetadata, updatedAt: new Date() };
    this.rows.set(id, updated);
    return updated;
  }

  private mustOwn(id: string, userId: string): WardrobeItem {
    const row = this.rows.get(id);
    if (row === undefined || row.userId !== userId || this.deleted.has(id)) {
      throw new NotFoundError('Wardrobe item not found');
    }
    return row;
  }
}
