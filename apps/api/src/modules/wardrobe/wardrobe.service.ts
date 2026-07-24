import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError, ValidationError } from '@persona/shared';
import { STORAGE } from '../../infra/storage/storage.port';
import type { StoragePort } from '../../infra/storage/storage.port';
import type { WardrobeImage } from '../media/domain/wardrobe-image.entity';
import { WARDROBE_IMAGE_REPOSITORY } from '../media/domain/wardrobe-image.repository';
import type { WardrobeImageRepository } from '../media/domain/wardrobe-image.repository';
import type { CreateWardrobeItemDto } from './dto/create-wardrobe-item.dto';
import type { QueryWardrobeItemsDto } from './dto/query-wardrobe-items.dto';
import type { UpdateWardrobeItemDto } from './dto/update-wardrobe-item.dto';
import type { WardrobeItem } from './domain/wardrobe-item.entity';
import { WARDROBE_ITEM_REPOSITORY } from './domain/wardrobe-item.repository';
import type { WardrobeItemRepository } from './domain/wardrobe-item.repository';

/** A linked image projected for the item detail (no storage key leaks out). */
export interface WardrobeItemImageView {
  readonly id: string;
  readonly status: WardrobeImage['status'];
  readonly isPrimary: boolean;
  readonly position: number | null;
  readonly contentType: string;
  /** Signed download URL, or null while the image has no bytes yet. */
  readonly url: string | null;
}

/** A wardrobe item together with its linked images. */
export type WardrobeItemDetail = WardrobeItem & { images: WardrobeItemImageView[] };

/** An item enriched with a ready-to-render signed URL for its primary image. */
export type WardrobeItemListEntry = WardrobeItem & { imageUrl: string | null };

/** A page of items plus pagination echo for the client. */
export interface WardrobeItemListView {
  readonly items: WardrobeItemListEntry[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
}

const DEFAULT_LIMIT = 50;

/**
 * Wardrobe application service (RFC 0002). Owns all wardrobe business rules;
 * controllers stay thin. Depends only on ports: its own item repository and the
 * Media image repository (to link images — the FK lives on `WardrobeImage`, so
 * Wardrobe drives that single write while Media stays independent of Wardrobe,
 * ADR 0008). No Vision here — attributes are entered manually in Slice 3.
 */
@Injectable()
export class WardrobeService {
  constructor(
    @Inject(WARDROBE_ITEM_REPOSITORY) private readonly items: WardrobeItemRepository,
    @Inject(WARDROBE_IMAGE_REPOSITORY) private readonly images: WardrobeImageRepository,
    @Inject(STORAGE) private readonly storage: StoragePort,
  ) {}

  /** Signed URL for an item's primary (first in display order) image, or null. */
  private async primaryImageUrl(itemId: string, userId: string): Promise<string | null> {
    const linked = await this.images.listByItem(itemId, userId);
    // Any image with bytes in storage — 'uploaded' or 'processed' (analysis
    // flips the status), but not 'pending'/'failed'.
    const usable = linked.filter((img) => img.status === 'uploaded' || img.status === 'processed');
    // Same ordering the detail gallery uses (primary flag, then position), so
    // the tile thumbnail matches the first photo shown on the detail screen.
    const chosen = sortImagesForDisplay(usable)[0] ?? null;
    if (chosen === null) return null;
    return this.storage.createDownloadUrl(chosen.storageKey);
  }

  create(userId: string, dto: CreateWardrobeItemDto): Promise<WardrobeItem> {
    return this.items.create({
      userId,
      category: dto.category,
      name: dto.name,
      subcategory: dto.subcategory,
      brand: dto.brand,
      size: dto.size,
      pattern: dto.pattern,
      formality: dto.formality,
      condition: dto.condition,
      primaryColorFamily: dto.primaryColorFamily,
      colors: dto.colors,
      materials: dto.materials,
      seasons: dto.seasons,
      occasions: dto.occasions,
      isFavorite: dto.isFavorite,
      provenance: dto.provenance,
    });
  }

  async list(userId: string, query: QueryWardrobeItemsDto): Promise<WardrobeItemListView> {
    const limit = query.limit ?? DEFAULT_LIMIT;
    const offset = query.offset ?? 0;
    const page = await this.items.list(userId, {
      category: query.category,
      status: query.status ?? 'active',
      isFavorite: query.isFavorite,
      limit,
      offset,
    });
    const items = await Promise.all(
      page.items.map(async (item) => ({
        ...item,
        imageUrl: await this.primaryImageUrl(item.id, userId),
      })),
    );
    return { items, total: page.total, limit, offset };
  }

  async getById(userId: string, id: string): Promise<WardrobeItemDetail> {
    const item = await this.requireItem(userId, id);
    const linked = await this.images.listByItem(id, userId);
    const images = await Promise.all(
      sortImagesForDisplay(linked).map((img) => this.toImageView(img)),
    );
    return { ...item, images };
  }

  /** Project a linked image for the client, signing a URL when bytes exist. */
  private async toImageView(image: WardrobeImage): Promise<WardrobeItemImageView> {
    const hasBytes = image.status === 'uploaded' || image.status === 'processed';
    return {
      id: image.id,
      status: image.status,
      isPrimary: image.isPrimary,
      position: image.position,
      contentType: image.contentType,
      url: hasBytes ? await this.storage.createDownloadUrl(image.storageKey) : null,
    };
  }

  update(userId: string, id: string, dto: UpdateWardrobeItemDto): Promise<WardrobeItem> {
    return this.items.update(id, userId, {
      name: dto.name,
      category: dto.category,
      subcategory: dto.subcategory,
      brand: dto.brand,
      size: dto.size,
      pattern: dto.pattern,
      formality: dto.formality,
      condition: dto.condition,
      primaryColorFamily: dto.primaryColorFamily,
      colors: dto.colors,
      materials: dto.materials,
      seasons: dto.seasons,
      occasions: dto.occasions,
      isFavorite: dto.isFavorite,
      status: dto.status,
      provenance: dto.provenance,
    });
  }

  remove(userId: string, id: string): Promise<void> {
    return this.items.softDelete(id, userId);
  }

  /**
   * Persist the AI-analysis envelope (suggestions + provenance). Writes ONLY
   * `aiMetadata` — never canonical attribute columns (ADR 0011: AI never
   * bypasses human verification). Called by the analysis pipeline.
   */
  recordAnalysis(userId: string, itemId: string, aiMetadata: unknown): Promise<WardrobeItem> {
    return this.items.setAiMetadata(itemId, userId, aiMetadata);
  }

  /**
   * Human verification: apply the person's confirmed attributes to the canonical
   * columns, then mark the analysis `verified`. This is the ONLY path by which
   * AI-derived attributes reach the domain model (ADR 0011).
   */
  async verifyAnalysis(
    userId: string,
    itemId: string,
    dto: UpdateWardrobeItemDto,
  ): Promise<WardrobeItem> {
    const updated = await this.update(userId, itemId, dto);
    const existing = (updated.aiMetadata ?? {}) as Record<string, unknown>;
    const aiMetadata = {
      ...existing,
      status: 'verified',
      review: { verifiedAt: new Date().toISOString() },
    };
    return this.items.setAiMetadata(itemId, userId, aiMetadata);
  }

  /** Attach an uploaded image to an item; returns the item with its images. */
  async linkImage(
    userId: string,
    itemId: string,
    imageId: string,
    position?: number,
  ): Promise<WardrobeItemDetail> {
    await this.requireItem(userId, itemId);
    const image = await this.images.findByIdForUser(imageId, userId);
    if (image === null) {
      throw new NotFoundError('Image not found');
    }
    if (image.status !== 'uploaded' && image.status !== 'processed') {
      throw new ValidationError('Image is not uploaded yet.', { status: image.status });
    }
    await this.images.attachToItem(imageId, userId, itemId, { position });
    return this.getById(userId, itemId);
  }

  /** Detach an image from an item. */
  async unlinkImage(userId: string, itemId: string, imageId: string): Promise<void> {
    await this.requireItem(userId, itemId);
    const image = await this.images.findByIdForUser(imageId, userId);
    if (image === null || image.wardrobeItemId !== itemId) {
      throw new NotFoundError('Image is not linked to this item.');
    }
    await this.images.attachToItem(imageId, userId, null);
  }

  private async requireItem(userId: string, id: string): Promise<WardrobeItem> {
    const item = await this.items.findByIdForUser(id, userId);
    if (item === null) {
      throw new NotFoundError('Wardrobe item not found');
    }
    return item;
  }
}

/**
 * Display order for a garment's images: the primary first, then by explicit
 * `position` (unset sinks to the end), ties keeping repository order (stable).
 */
function sortImagesForDisplay(images: WardrobeImage[]): WardrobeImage[] {
  return [...images].sort((a, b) => {
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
    const pa = a.position ?? Number.MAX_SAFE_INTEGER;
    const pb = b.position ?? Number.MAX_SAFE_INTEGER;
    return pa - pb;
  });
}
