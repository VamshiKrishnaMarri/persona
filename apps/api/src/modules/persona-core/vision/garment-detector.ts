import { Inject, Injectable } from '@nestjs/common';
import { AI_GATEWAY } from '@persona/shared';
import type { AiImageRef, AiStructuredResponse, IAiGateway } from '@persona/shared';
import type { BoundingBox, DetectionReport } from './contracts';
import { DETECTION_PROMPT, DETECTION_SCHEMA } from './prompts';

/**
 * Stage 2 — garment detection (ADR 0011, refinement 2). Produces the reusable
 * {@link DetectionReport} (image assessment), kept separate from attribute
 * extraction. Depends only on the gateway port; the provider is config-selected.
 */
@Injectable()
export class GarmentDetector {
  constructor(@Inject(AI_GATEWAY) private readonly gateway: IAiGateway) {}

  async detect(image: AiImageRef): Promise<AiStructuredResponse<DetectionReport>> {
    const res = await this.gateway.analyzeImage<Record<string, unknown>>({
      images: [image],
      prompt: DETECTION_PROMPT,
      schema: DETECTION_SCHEMA,
    });
    return { ...res, data: toReport(res.data) };
  }
}

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

function toReport(raw: Record<string, unknown>): DetectionReport {
  const notes = Array.isArray(raw.notes)
    ? raw.notes.filter((n): n is string => typeof n === 'string')
    : [];
  return {
    garmentPresent: raw.garmentPresent === true,
    confidence: clamp01(Number(raw.confidence ?? 0)),
    region: toRegion(raw.region),
    multiple: raw.multiple === true,
    notes,
  };
}

function toRegion(value: unknown): BoundingBox | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const r = value as Record<string, unknown>;
  const nums = ['x', 'y', 'width', 'height'].map((k) => Number(r[k]));
  if (nums.some((n) => !Number.isFinite(n))) {
    return null;
  }
  const [x, y, width, height] = nums as [number, number, number, number];
  return { x: clamp01(x), y: clamp01(y), width: clamp01(width), height: clamp01(height) };
}
