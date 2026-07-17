import { apiFetch } from '../../../lib/api-client';
import type {
  UpdateWardrobeItemInput,
  WardrobeFilters,
  WardrobeItem,
  WardrobeItemPage,
} from './types';

/** Item detail includes its linked images (Slice-3 `GET /wardrobe/items/:id`). */
export interface WardrobeItemDetail extends WardrobeItem {
  images: {
    id: string;
    status: string;
    isPrimary: boolean;
    position: number | null;
    contentType: string;
  }[];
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

/** Link an uploaded image to an item (Slice-3 `POST /wardrobe/items/:id/images`). */
export const linkImageToItem = (itemId: string, imageId: string): Promise<WardrobeItemDetail> =>
  apiFetch<WardrobeItemDetail>(`/wardrobe/items/${itemId}/images`, {
    method: 'POST',
    body: JSON.stringify({ imageId }),
  });
