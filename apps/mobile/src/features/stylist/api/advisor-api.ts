import { apiFetch } from '../../../lib/api-client';
import type { AdviceRequest, AdviceResult } from '@persona/types';

/**
 * Ask the AI Fashion Advisor for looks. The API interprets the intent, reasons
 * with Gemini, and validates every owned garment against the wardrobe — the
 * client just renders. Works for any wardrobe size (empty → Inspire).
 */
export const requestAdvice = (body: AdviceRequest): Promise<AdviceResult> =>
  apiFetch<AdviceResult>('/advisor/advise', {
    method: 'POST',
    body: JSON.stringify(body),
  });
