import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { WardrobeItem as PrismaWardrobeItem } from '@prisma/client';
import { NotFoundError } from '@persona/shared';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import type {
  CreateWardrobeItemInput,
  ListWardrobeItemsFilter,
  UpdateWardrobeItemInput,
  WardrobeColor,
  WardrobeItem,
  WardrobeItemPage,
  WardrobeMaterial,
} from '../domain/wardrobe-item.entity';
import type { WardrobeItemRepository } from '../domain/wardrobe-item.repository';

/** Prisma-backed {@link WardrobeItemRepository} (ADR 0006). */
@Injectable()
export class PrismaWardrobeItemRepository implements WardrobeItemRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateWardrobeItemInput): Promise<WardrobeItem> {
    const row = await this.prisma.wardrobeItem.create({
      data: {
        userId: input.userId,
        category: input.category,
        name: input.name ?? null,
        subcategory: input.subcategory ?? null,
        brand: input.brand ?? null,
        size: input.size ?? null,
        pattern: input.pattern ?? null,
        formality: input.formality ?? null,
        condition: input.condition ?? null,
        primaryColorFamily: input.primaryColorFamily ?? null,
        colors: toJson(input.colors ?? []),
        materials: toJson(input.materials ?? []),
        seasons: input.seasons ?? [],
        occasions: input.occasions ?? [],
        isFavorite: input.isFavorite ?? false,
        provenance: input.provenance ?? 'owned',
      },
    });
    return toItem(row);
  }

  async findByIdForUser(id: string, userId: string): Promise<WardrobeItem | null> {
    const row = await this.prisma.wardrobeItem.findFirst({
      where: { id, userId, deletedAt: null },
    });
    return row === null ? null : toItem(row);
  }

  async list(userId: string, filter: ListWardrobeItemsFilter): Promise<WardrobeItemPage> {
    const where: Prisma.WardrobeItemWhereInput = {
      userId,
      deletedAt: null,
      ...(filter.category !== undefined ? { category: filter.category } : {}),
      ...(filter.status !== undefined ? { status: filter.status } : {}),
      ...(filter.isFavorite !== undefined ? { isFavorite: filter.isFavorite } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.wardrobeItem.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: filter.limit,
        skip: filter.offset,
      }),
      this.prisma.wardrobeItem.count({ where }),
    ]);
    return { items: rows.map(toItem), total };
  }

  async update(id: string, userId: string, patch: UpdateWardrobeItemInput): Promise<WardrobeItem> {
    await this.ensureOwned(id, userId);
    const data: Prisma.WardrobeItemUpdateInput = {};
    if (patch.name !== undefined) data.name = patch.name;
    if (patch.category !== undefined) data.category = patch.category;
    if (patch.subcategory !== undefined) data.subcategory = patch.subcategory;
    if (patch.brand !== undefined) data.brand = patch.brand;
    if (patch.size !== undefined) data.size = patch.size;
    if (patch.pattern !== undefined) data.pattern = patch.pattern;
    if (patch.formality !== undefined) data.formality = patch.formality;
    if (patch.condition !== undefined) data.condition = patch.condition;
    if (patch.primaryColorFamily !== undefined) data.primaryColorFamily = patch.primaryColorFamily;
    if (patch.colors !== undefined) data.colors = toJson(patch.colors);
    if (patch.materials !== undefined) data.materials = toJson(patch.materials);
    if (patch.seasons !== undefined) data.seasons = patch.seasons;
    if (patch.occasions !== undefined) data.occasions = patch.occasions;
    if (patch.isFavorite !== undefined) data.isFavorite = patch.isFavorite;
    if (patch.status !== undefined) data.status = patch.status;
    if (patch.provenance !== undefined) data.provenance = patch.provenance;
    const row = await this.prisma.wardrobeItem.update({ where: { id }, data });
    return toItem(row);
  }

  async softDelete(id: string, userId: string): Promise<void> {
    await this.ensureOwned(id, userId);
    await this.prisma.wardrobeItem.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async setAiMetadata(id: string, userId: string, aiMetadata: unknown): Promise<WardrobeItem> {
    await this.ensureOwned(id, userId);
    const row = await this.prisma.wardrobeItem.update({
      where: { id },
      data: { aiMetadata: aiMetadata as Prisma.InputJsonValue },
    });
    return toItem(row);
  }

  /** Ownership guard: scope by userId first so a caller cannot touch others' rows. */
  private async ensureOwned(id: string, userId: string): Promise<void> {
    const existing = await this.prisma.wardrobeItem.findFirst({
      where: { id, userId, deletedAt: null },
      select: { id: true },
    });
    if (existing === null) {
      throw new NotFoundError('Wardrobe item not found');
    }
  }
}

function toJson(value: WardrobeColor[] | WardrobeMaterial[]): Prisma.InputJsonValue {
  return value as unknown as Prisma.InputJsonValue;
}

function fromJsonArray<T>(value: Prisma.JsonValue): T[] {
  return Array.isArray(value) ? (value as unknown as T[]) : [];
}

function toItem(row: PrismaWardrobeItem): WardrobeItem {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    category: row.category,
    subcategory: row.subcategory,
    brand: row.brand,
    size: row.size,
    pattern: row.pattern,
    formality: row.formality,
    condition: row.condition,
    primaryColorFamily: row.primaryColorFamily,
    colors: fromJsonArray<WardrobeColor>(row.colors),
    materials: fromJsonArray<WardrobeMaterial>(row.materials),
    seasons: row.seasons,
    occasions: row.occasions,
    isFavorite: row.isFavorite,
    status: row.status,
    provenance: row.provenance,
    wearCount: row.wearCount,
    lastWornAt: row.lastWornAt,
    aiMetadata: row.aiMetadata ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
