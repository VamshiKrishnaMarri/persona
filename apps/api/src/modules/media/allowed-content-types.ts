/**
 * Maximum accepted upload size. Authoritative: enforced server-side by a HEAD
 * against storage at `complete` (the presigned PUT itself cannot cap size).
 */
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

/** Image MIME types Persona accepts for wardrobe uploads. */
export const ALLOWED_IMAGE_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
] as const;

export type AllowedImageContentType = (typeof ALLOWED_IMAGE_CONTENT_TYPES)[number];

/** File extension used when composing the storage key for each content type. */
export const IMAGE_EXTENSION: Readonly<Record<AllowedImageContentType, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

export function isAllowedImageContentType(value: string): value is AllowedImageContentType {
  return (ALLOWED_IMAGE_CONTENT_TYPES as readonly string[]).includes(value);
}
