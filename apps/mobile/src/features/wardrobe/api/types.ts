/** Wardrobe API shapes (mirror the Slice-3 backend contract; docs/rfc/0002). */

export type WardrobeCategory =
  | 'top'
  | 'bottom'
  | 'one_piece'
  | 'outerwear'
  | 'footwear'
  | 'accessory'
  | 'undergarment'
  | 'other';

export type ItemStatus = 'active' | 'archived';

export interface WardrobeColor {
  family: string;
  name?: string;
  hex?: string;
  isPrimary?: boolean;
}

export interface WardrobeMaterial {
  name: string;
  percentage?: number;
}

export interface WardrobeItem {
  id: string;
  userId: string;
  name: string | null;
  category: WardrobeCategory;
  subcategory: string | null;
  brand: string | null;
  size: string | null;
  pattern: string | null;
  formality: string | null;
  condition: string | null;
  primaryColorFamily: string | null;
  colors: WardrobeColor[];
  materials: WardrobeMaterial[];
  seasons: string[];
  occasions: string[];
  isFavorite: boolean;
  status: ItemStatus;
  provenance: string;
  wearCount: number;
  lastWornAt: string | null;
  aiMetadata: unknown;
  /** Signed URL for the item's primary image (from the list endpoint); null if none. */
  imageUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WardrobeItemPage {
  items: WardrobeItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface WardrobeFilters {
  category?: WardrobeCategory;
  status?: ItemStatus;
  isFavorite?: boolean;
  limit?: number;
  offset?: number;
}

/** Editable attributes sent to PATCH /wardrobe/items/:id. */
export interface UpdateWardrobeItemInput {
  name?: string | null;
  category?: WardrobeCategory;
  subcategory?: string | null;
  brand?: string | null;
  size?: string | null;
  pattern?: string;
  formality?: string;
  primaryColorFamily?: string;
  colors?: WardrobeColor[];
  materials?: WardrobeMaterial[];
  seasons?: string[];
  occasions?: string[];
  isFavorite?: boolean;
  status?: ItemStatus;
}
