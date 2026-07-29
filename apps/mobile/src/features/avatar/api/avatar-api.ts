import { apiFetch, ApiError } from '../../../lib/api-client';
import type { AvatarView, CreateAvatarRequest } from '@persona/types';

/** Start generating an avatar (async). Returns the queued avatar to poll. */
export const createAvatar = (body: CreateAvatarRequest): Promise<AvatarView> =>
  apiFetch<AvatarView>('/avatar/create', { method: 'POST', body: JSON.stringify(body) });

/** Generate a fresh version from new photos. */
export const regenerateAvatar = (body: CreateAvatarRequest): Promise<AvatarView> =>
  apiFetch<AvatarView>('/avatar/regenerate', { method: 'POST', body: JSON.stringify(body) });

/** Poll one avatar's status (queued → processing → ready | failed). */
export const getAvatar = (id: string): Promise<AvatarView> => apiFetch<AvatarView>(`/avatar/${id}`);

/** The caller's current avatar, or null when they don't have one yet. */
export const getMyAvatar = async (): Promise<AvatarView | null> => {
  try {
    return await apiFetch<AvatarView>('/avatar/me');
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
};

export const deleteAvatar = async (id: string): Promise<void> => {
  await apiFetch<undefined>(`/avatar/${id}`, { method: 'DELETE' });
};
