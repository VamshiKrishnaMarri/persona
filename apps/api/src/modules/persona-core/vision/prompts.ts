import type { JsonSchema } from '@persona/shared';

/**
 * Versioned prompt + schema registry for the vision pipeline (ADR 0011). Every
 * analysis stamps these versions into provenance; a change bumps the version and
 * must pass a golden-set eval before becoming default. Prompts live above the
 * gateway; only adapters see a vendor SDK.
 */

export const DETECTION_VERSION = 'garment-detect@1';
export const EXTRACTION_PROMPT_VERSION = 'garment-extract@1';

/** Stage 2 — detection: assess whether a garment is present and where. */
export const DETECTION_PROMPT =
  'Assess the image for a single wearable garment. Report whether a garment is ' +
  'present, your confidence, its bounding region, and whether multiple garments ' +
  'appear. Do not describe attributes.';

export const DETECTION_SCHEMA: JsonSchema = {
  type: 'object',
  required: ['garmentPresent', 'confidence'],
  properties: {
    garmentPresent: { type: 'boolean' },
    confidence: { type: 'number' },
    multiple: { type: 'boolean' },
    region: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        y: { type: 'number' },
        width: { type: 'number' },
        height: { type: 'number' },
      },
    },
    notes: { type: 'array', items: { type: 'string' } },
  },
};

/** Stage 3 — extraction: structured attributes for the detected garment. */
export const EXTRACTION_PROMPT =
  'Extract structured attributes for the garment: category, subcategory, colors ' +
  '(with family and hex), materials, pattern, formality, seasons, occasions. ' +
  'Provide a confidence in [0,1] per attribute. Do not guess brand, size, or ' +
  'condition.';

export const EXTRACTION_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    category: { type: 'string' },
    subcategory: { type: 'string' },
    primaryColor: { type: 'string' },
    colors: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          family: { type: 'string' },
          hex: { type: 'string' },
        },
      },
    },
    materials: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, percentage: { type: 'number' } },
      },
    },
    pattern: { type: 'string' },
    formality: { type: 'string' },
    seasons: { type: 'array', items: { type: 'string' } },
    occasions: { type: 'array', items: { type: 'string' } },
    confidence: { type: 'object' },
  },
};
