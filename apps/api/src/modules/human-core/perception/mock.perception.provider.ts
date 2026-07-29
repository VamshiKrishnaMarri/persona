import { Injectable } from '@nestjs/common';
import {
  CANONICAL_HUMAN_SCHEMA_VERSION,
  type CanonicalHuman,
  type CanonicalMeasurement,
} from '@persona/types';
import { HUMAN_CORE_PIPELINE_VERSION } from '../human-core.version';
import type { PerceptionInput, PerceptionProvider } from './perception.provider';

/** Rough anthropometric ratios (× height) — deterministic offline estimate only. */
const RATIO: Record<string, number> = {
  chest: 0.52,
  waist: 0.45,
  hip: 0.53,
  inseam: 0.45,
  shoulder: 0.245,
  sleeve: 0.34,
  neck: 0.2,
  thigh: 0.31,
};

/**
 * Deterministic, offline {@link PerceptionProvider}. Derives a plausible
 * {@link CanonicalHuman} from height (+ optional weight) using coarse
 * anthropometric ratios — with honestly LOW confidence, because no photo
 * analysis has run. It exists so the Human Core pipeline is runnable + testable
 * before the twin-worker (real seg/pose/depth models) is deployed. The real
 * provider produces the same contract with real confidence.
 */
@Injectable()
export class MockPerceptionProvider implements PerceptionProvider {
  readonly name = 'mock';

  async perceive(input: PerceptionInput): Promise<CanonicalHuman> {
    const h = input.heightCm;
    // Confidence is low from height alone; a real photo pipeline raises it.
    const conf = input.images.length >= 2 ? 0.45 : 0.3;
    const measure = (site: string): CanonicalMeasurement => ({
      valueCm: Math.round((RATIO[site] ?? 0) * h * 10) / 10,
      confidence: conf,
    });
    const estimatedMeasurements: Record<string, CanonicalMeasurement> = {};
    for (const site of Object.keys(RATIO)) estimatedMeasurements[site] = measure(site);

    const bmi =
      input.weightKg !== undefined ? Math.round((input.weightKg / (h / 100) ** 2) * 10) / 10 : null;

    return {
      schemaVersion: CANONICAL_HUMAN_SCHEMA_VERSION,
      heightCm: h,
      weightKg: input.weightKg ?? null,
      estimatedMeasurements,
      bodyShape: {
        shoulderWidthCm: Math.round((RATIO.shoulder ?? 0.245) * h * 10) / 10,
        torsoRatio: 0.3,
        legRatio: 0.47,
        bmi,
        build: bmi === null ? null : bmi < 20 ? 'slim' : bmi < 27 ? 'average' : 'broad',
      },
      pose: [], // no keypoints without the real pose model
      segmentationRef: null,
      confidence: conf,
      metadata: {
        pipelineVersion: HUMAN_CORE_PIPELINE_VERSION,
        perceptionProvider: this.name,
        bodyModelProvider: null,
      },
    };
  }
}
