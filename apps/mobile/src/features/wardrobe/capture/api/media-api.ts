import { apiFetch } from '../../../../lib/api-client';

export interface CreatedUpload {
  imageId: string;
  uploadUrl: string;
  storageKey: string;
  expiresAt: string;
}

/** Request a short-lived signed URL to upload one image (Slice-2 Media API). */
export const createUpload = (contentType: string): Promise<CreatedUpload> =>
  apiFetch<CreatedUpload>('/media/uploads', {
    method: 'POST',
    body: JSON.stringify({ contentType }),
  });

/** Confirm the bytes landed; the server HEAD-validates size + content type. */
export const completeUpload = (
  imageId: string,
  meta: { sizeBytes?: number; width?: number; height?: number },
): Promise<unknown> =>
  apiFetch<unknown>(`/media/uploads/${imageId}/complete`, {
    method: 'POST',
    body: JSON.stringify(meta),
  });

/**
 * PUT the local file bytes straight to the signed R2 URL — never through the
 * API (docs/0010). Throws on a non-2xx so the caller can mark the photo failed
 * and offer a retry without re-picking.
 */
export async function uploadBytes(
  uploadUrl: string,
  uri: string,
  contentType: string,
): Promise<void> {
  const file = await fetch(uri);
  const blob = await file.blob();
  const res = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'content-type': contentType },
    body: blob,
  });
  if (!res.ok) {
    throw new Error(`Upload failed (${res.status})`);
  }
}
