import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { track } from '../../../lib/analytics';
import {
  deleteWardrobeItem,
  getWardrobeItem,
  listWardrobeItems,
  updateWardrobeItem,
} from './wardrobe-api';
import type { UpdateWardrobeItemInput, WardrobeFilters, WardrobeItemPage } from './types';

/** Stable query keys for cache reads/writes + invalidation. */
export const wardrobeKeys = {
  all: ['wardrobe'] as const,
  lists: () => [...wardrobeKeys.all, 'list'] as const,
  list: (filters: WardrobeFilters) => [...wardrobeKeys.lists(), filters] as const,
  detail: (id: string) => [...wardrobeKeys.all, 'detail', id] as const,
};

export function useWardrobeItems(filters: WardrobeFilters) {
  return useQuery({
    queryKey: wardrobeKeys.list(filters),
    queryFn: () => listWardrobeItems(filters),
  });
}

export function useWardrobeItem(id: string) {
  return useQuery({ queryKey: wardrobeKeys.detail(id), queryFn: () => getWardrobeItem(id) });
}

/** Optimistic favourite toggle across all cached list pages. */
export function useToggleFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isFavorite }: { id: string; isFavorite: boolean }) =>
      updateWardrobeItem(id, { isFavorite }),
    onMutate: async ({ id, isFavorite }) => {
      await qc.cancelQueries({ queryKey: wardrobeKeys.lists() });
      const prev = qc.getQueriesData<WardrobeItemPage>({ queryKey: wardrobeKeys.lists() });
      qc.setQueriesData<WardrobeItemPage>({ queryKey: wardrobeKeys.lists() }, (page) =>
        page === undefined
          ? page
          : { ...page, items: page.items.map((it) => (it.id === id ? { ...it, isFavorite } : it)) },
      );
      track('wardrobe_item_favorited', { isFavorite });
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      ctx?.prev.forEach(([key, data]) => qc.setQueryData(key, data));
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: wardrobeKeys.lists() });
    },
  });
}

/** Optimistic soft-delete across all cached list pages. */
export function useDeleteItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteWardrobeItem(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: wardrobeKeys.lists() });
      const prev = qc.getQueriesData<WardrobeItemPage>({ queryKey: wardrobeKeys.lists() });
      qc.setQueriesData<WardrobeItemPage>({ queryKey: wardrobeKeys.lists() }, (page) =>
        page === undefined
          ? page
          : {
              ...page,
              items: page.items.filter((it) => it.id !== id),
              total: Math.max(0, page.total - 1),
            },
      );
      track('wardrobe_item_deleted', {});
      return { prev };
    },
    onError: (_err, _id, ctx) => {
      ctx?.prev.forEach(([key, data]) => qc.setQueryData(key, data));
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: wardrobeKeys.lists() });
    },
  });
}

/** Update an item's attributes (used by the edit flow once its design lands). */
export function useUpdateItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: UpdateWardrobeItemInput }) =>
      updateWardrobeItem(id, patch),
    onSuccess: (_data, { id }) => {
      track('wardrobe_item_updated', {});
      void qc.invalidateQueries({ queryKey: wardrobeKeys.lists() });
      void qc.invalidateQueries({ queryKey: wardrobeKeys.detail(id) });
    },
  });
}
