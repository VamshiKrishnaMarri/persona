import type { JsonSchema } from '@persona/shared';
import type { MeasurementKey } from '@persona/types';

/**
 * Versioned prompt + schema for AI body-measurement estimation (Agent 1).
 *
 * Confidence is a first-class output: the model returns a confidence per
 * measurement and is told to return `null` for anything it cannot estimate
 * confidently rather than guess (ADR 0011 — surface uncertainty, don't
 * fabricate). Height is passed as a scale reference. Overall image quality and
 * a coarse body type are captured as metadata for later avatar/confidence use.
 */
export const MEASUREMENT_ESTIMATION_VERSION = 'body-measure@1';

const MEASURE_KEYS: MeasurementKey[] = ['chest', 'waist', 'hip', 'inseam', 'shoulder'];

export function buildMeasurementPrompt(heightCm?: number): string {
  const scale =
    heightCm !== undefined
      ? ` The person's height is ${String(heightCm)} cm — use it as the scale reference.`
      : ' No height was provided; estimate scale from the framing and lower your confidence.';
  return (
    'You are given one or two photos of a person (front, and optionally side), ' +
    'standing naturally.' +
    scale +
    ' Estimate these body measurements in centimetres: ' +
    `${MEASURE_KEYS.join(', ')}. For EACH measurement return an object ` +
    '{ valueCm, confidence } where confidence is in [0,1]. If you cannot ' +
    'estimate a measurement confidently, return null for it rather than ' +
    'guessing. Also report imageQualityScore in [0,1], a coarse bodyType if ' +
    'clearly visible, and brief notes on anything limiting accuracy (pose, ' +
    'crop, lighting, loose clothing). Return valid JSON only.'
  );
}

const measurementProp: JsonSchema = {
  type: 'object',
  properties: {
    valueCm: { type: 'number' },
    confidence: { type: 'number' },
  },
};

export const MEASUREMENT_ESTIMATION_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    measurements: {
      type: 'object',
      properties: {
        chest: measurementProp,
        waist: measurementProp,
        hip: measurementProp,
        inseam: measurementProp,
        shoulder: measurementProp,
      },
    },
    imageQualityScore: { type: 'number' },
    bodyType: { type: 'string' },
    notes: { type: 'array', items: { type: 'string' } },
  },
};

/** The raw provider output shape (before normalization to `Measurement[]`). */
export interface RawMeasurementEstimate {
  measurements?: Partial<
    Record<MeasurementKey, { valueCm?: number | null; confidence?: number } | null>
  >;
  imageQualityScore?: number;
  bodyType?: string;
  notes?: string[];
}
