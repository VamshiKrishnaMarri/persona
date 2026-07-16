import type {
  CreateWardrobeItemInput,
  ListWardrobeItemsFilter,
  UpdateWardrobeItemInput,
  WardrobeItem,
  WardrobeItemPage,
} from './wardrobe-item.entity';

/**
 * Persistence port for {@link WardrobeItem} (ADR 0006). Every read/write is
 * scoped by `userId` so a caller can only ever touch its own wardrobe. Reads
 * exclude soft-deleted rows; `update`/`softDelete` throw `NotFoundError` when
 * the item is missing or not owned.
 */
export interface WardrobeItemRepository {
  create(input: CreateWardrobeItemInput): Promise<WardrobeItem>;
  findByIdForUser(id: string, userId: string): Promise<WardrobeItem | null>;
  list(userId: string, filter: ListWardrobeItemsFilter): Promise<WardrobeItemPage>;
  update(id: string, userId: string, patch: UpdateWardrobeItemInput): Promise<WardrobeItem>;
  softDelete(id: string, userId: string): Promise<void>;
}

/** DI token for {@link WardrobeItemRepository}. */
export const WARDROBE_ITEM_REPOSITORY = Symbol('WARDROBE_ITEM_REPOSITORY');
