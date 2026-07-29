import { Inject, Injectable } from '@nestjs/common';
import { AI_GATEWAY } from '@persona/shared';
import type { AiImageRef, IAiGateway } from '@persona/shared';
import type { BoundingBox, DetectedGarment } from '@persona/types';
import { MULTI_DETECTION_PROMPT, MULTI_DETECTION_SCHEMA } from '../prompts';
import type { DetectionProviderResult, GarmentDetectionProvider } from './garment-detection.provider';

interface RawDetection {
  garments?: unknown;
}

const CATEGORY_LABELS = new Set([
  'top',
  'bottom',
  'one_piece',
  'outerwear',
  'footwear',
  'accessory',
  'other',
]);

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

/**
 * Gemini implementation of {@link GarmentDetectionProvider}. Asks the vision
 * gateway for every garment's bounding box + coarse label, then hardens the
 * output: coordinates are clamped to [0,1], boxes trimmed to stay in-frame, and
 * degenerate (zero-area) boxes dropped. Only adapters import a vendor SDK — this
 * one goes through the gateway port, so the provider itself stays swappable.
 */
@Injectable()
export class GeminiGarmentDetectionProvider implements GarmentDetectionProvider {
  readonly name = 'gemini';

  constructor(@Inject(AI_GATEWAY) private readonly gateway: IAiGateway) {}

  async detect(image: AiImageRef): Promise<DetectionProviderResult> {
    const res = await this.gateway.analyzeImage<RawDetection>({
      images: [image],
      prompt: MULTI_DETECTION_PROMPT,
      schema: MULTI_DETECTION_SCHEMA,
    });

    const raw = Array.isArray(res.data.garments) ? res.data.garments : [];
    const garments = raw
      .map(toDetectedGarment)
      .filter((g): g is DetectedGarment => g !== null);

    return {
      garments,
      provider: 'gemini',
      model: res.model,
      usage: res.usage,
      latencyMs: res.latencyMs,
    };
  }
}

function toBoundingBox(value: unknown): BoundingBox | null {
  if (typeof value !== 'object' || value === null) return null;
  const r = value as Record<string, unknown>;
  const nums = ['x', 'y', 'width', 'height'].map((k) => Number(r[k]));
  if (nums.some((n) => !Number.isFinite(n))) return null;
  const [x, y, w, h] = nums.map(clamp01) as [number, number, number, number];
  // Trim the box so it never spills past the image edge.
  const width = Math.min(w, 1 - x);
  const height = Math.min(h, 1 - y);
  if (width <= 0.01 || height <= 0.01) return null; // degenerate → drop
  return { x, y, width, height };
}

function toDetectedGarment(value: unknown): DetectedGarment | null {
  if (typeof value !== 'object' || value === null) return null;
  const r = value as Record<string, unknown>;
  const boundingBox = toBoundingBox(r.boundingBox);
  if (boundingBox === null) return null;
  const rawLabel = typeof r.label === 'string' ? r.label.trim().toLowerCase() : '';
  return {
    boundingBox,
    confidence: clamp01(Number(r.confidence ?? 0)),
    label: CATEGORY_LABELS.has(rawLabel) ? rawLabel : null,
  };
}
