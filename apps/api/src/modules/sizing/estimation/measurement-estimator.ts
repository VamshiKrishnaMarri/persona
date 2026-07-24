import { Inject, Injectable } from '@nestjs/common';
import { AI_GATEWAY } from '@persona/shared';
import type { AiImageRef, IAiGateway } from '@persona/shared';
import type { Measurement } from '@persona/types';
import { MEASUREMENT_KEYS } from '@persona/types';
import {
  MEASUREMENT_ESTIMATION_SCHEMA,
  MEASUREMENT_ESTIMATION_VERSION,
  buildMeasurementPrompt,
  type RawMeasurementEstimate,
} from './measurement-estimation.prompt';

/** Body measurements estimated from photos, with per-measurement confidence. */
export interface MeasurementEstimate {
  /** Estimated measurements — only those the model returned with a usable value. */
  measurements: Measurement[];
  /** Overall photo quality 0..1 (framing, lighting, pose). */
  imageQuality: number;
  /** Coarse body type, when visible. */
  bodyType?: string;
  /** Caveats limiting accuracy (pose, crop, lighting, loose clothing). */
  notes: string[];
  provider: string;
  promptVersion: string;
}

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));

/**
 * Estimates body measurements from one or two photos via the vision gateway
 * (Agent 1). It is the AI *measurement provider* — a drop-in alternative to
 * manual entry that produces the same `Measurement[]` the recommendation engine
 * already consumes (source `'estimated'` + confidence), so the engine is
 * unchanged. Uncertainty is surfaced, not guessed: measurements the model
 * couldn't estimate are simply omitted, and each returned value carries its own
 * confidence for the engine to discount and the UI to flag.
 */
@Injectable()
export class MeasurementEstimator {
  constructor(@Inject(AI_GATEWAY) private readonly gateway: IAiGateway) {}

  async estimate(images: AiImageRef[], heightCm?: number): Promise<MeasurementEstimate> {
    const res = await this.gateway.analyzeImage<RawMeasurementEstimate>({
      images,
      prompt: buildMeasurementPrompt(heightCm),
      schema: MEASUREMENT_ESTIMATION_SCHEMA,
    });
    return {
      ...normalize(res.data),
      provider: res.provider,
      promptVersion: MEASUREMENT_ESTIMATION_VERSION,
    };
  }
}

/** Map the raw provider output to `Measurement[]`, dropping anything unusable. */
export function normalize(
  raw: RawMeasurementEstimate,
): Pick<MeasurementEstimate, 'measurements' | 'imageQuality' | 'bodyType' | 'notes'> {
  const imageQuality = clamp01(raw.imageQualityScore ?? 0);
  const measurements: Measurement[] = [];
  for (const key of MEASUREMENT_KEYS) {
    const cell = raw.measurements?.[key];
    const value = cell?.valueCm;
    if (cell == null || typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
      continue; // uncertain / not returned → surfaced by omission, not a guess
    }
    measurements.push({
      key,
      value,
      source: 'estimated',
      confidence: clamp01(cell.confidence ?? imageQuality),
    });
  }
  return {
    measurements,
    imageQuality,
    ...(raw.bodyType !== undefined ? { bodyType: raw.bodyType } : {}),
    notes: raw.notes ?? [],
  };
}
