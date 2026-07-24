import { apiFetch } from '../../../lib/api-client';
import type {
  UpdateWardrobeItemInput,
  WardrobeCategory,
  WardrobeColor,
  WardrobeFilters,
  WardrobeItem,
  WardrobeItemPage,
  WardrobeMaterial,
} from './types';

/** Confirmed attributes applied when the user saves an analyzed garment. */
export interface VerifyWardrobeItemInput {
  name?: string;
  category?: WardrobeCategory;
  subcategory?: string;
  pattern?: string;
  formality?: string;
  primaryColorFamily?: string;
  colors?: WardrobeColor[];
  materials?: WardrobeMaterial[];
  seasons?: string[];
  occasions?: string[];
}

/** A garment's linked image, projected for display (signed URL, ordered). */
export interface WardrobeImageView {
  id: string;
  status: string;
  isPrimary: boolean;
  position: number | null;
  contentType: string;
  /** Signed download URL; null while the image has no bytes yet. */
  url: string | null;
}

/** Item detail includes its linked images (Slice-3 `GET /wardrobe/items/:id`). */
export interface WardrobeItemDetail extends WardrobeItem {
  images: WardrobeImageView[];
}

function toQuery(f: WardrobeFilters): string {
  const parts: string[] = [];
  if (f.category !== undefined) parts.push(`category=${encodeURIComponent(f.category)}`);
  if (f.status !== undefined) parts.push(`status=${encodeURIComponent(f.status)}`);
  if (f.isFavorite !== undefined) parts.push(`isFavorite=${String(f.isFavorite)}`);
  if (f.limit !== undefined) parts.push(`limit=${String(f.limit)}`);
  if (f.offset !== undefined) parts.push(`offset=${String(f.offset)}`);
  return parts.length > 0 ? `?${parts.join('&')}` : '';
}

export const listWardrobeItems = (filters: WardrobeFilters = {}): Promise<WardrobeItemPage> =>
  apiFetch<WardrobeItemPage>(`/wardrobe/items${toQuery(filters)}`);

export const getWardrobeItem = (id: string): Promise<WardrobeItemDetail> =>
  apiFetch<WardrobeItemDetail>(`/wardrobe/items/${id}`);

export const updateWardrobeItem = (
  id: string,
  patch: UpdateWardrobeItemInput,
): Promise<WardrobeItem> =>
  apiFetch<WardrobeItem>(`/wardrobe/items/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });

export const deleteWardrobeItem = async (id: string): Promise<void> => {
  await apiFetch<undefined>(`/wardrobe/items/${id}`, { method: 'DELETE' });
};

/** Create a draft item (e.g. category `other`) — used by the capture flow. */
export const createWardrobeItem = (input: {
  category: WardrobeItem['category'];
}): Promise<WardrobeItem> =>
  apiFetch<WardrobeItem>('/wardrobe/items', { method: 'POST', body: JSON.stringify(input) });

/**
 * Link an uploaded image to an item (Slice-3 `POST /wardrobe/items/:id/images`).
 * `position` sets its display order within the garment (0 = shown first).
 */
export const linkImageToItem = (
  itemId: string,
  imageId: string,
  position?: number,
): Promise<WardrobeItemDetail> =>
  apiFetch<WardrobeItemDetail>(`/wardrobe/items/${itemId}/images`, {
    method: 'POST',
    body: JSON.stringify(position !== undefined ? { imageId, position } : { imageId }),
  });

/**
 * Confirm AI-suggested attributes and persist them (Slice-3 `POST
 * /wardrobe/items/:id/verify`, ADR 0011). This is how a captured garment is
 * saved into the wardrobe.
 */
export const verifyWardrobeItem = (
  id: string,
  input: VerifyWardrobeItemInput,
): Promise<WardrobeItem> =>
  apiFetch<WardrobeItem>(`/wardrobe/items/${id}/verify`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
