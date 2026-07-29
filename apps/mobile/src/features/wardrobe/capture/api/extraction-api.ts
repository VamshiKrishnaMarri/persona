import { apiFetch } from '../../../../lib/api-client';
import type { ExtractionResult } from '@persona/types';

/**
 * Detect, crop, and catalogue every garment in one uploaded source image. The
 * source photo is temporary analysis input; each returned garment carries its
 * own crop image + suggested attributes to review and save independently.
 */
export const extractGarments = (imageId: string): Promise<ExtractionResult> =>
  apiFetch<ExtractionResult>('/extraction/garments', {
    method: 'POST',
    body: JSON.stringify({ imageId }),
  });
