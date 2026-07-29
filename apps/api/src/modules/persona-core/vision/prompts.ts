import type { JsonSchema } from '@persona/shared';

/**
 * Versioned prompt + schema registry for the vision pipeline (ADR 0011). Every
 * analysis stamps these versions into provenance; a change bumps the version and
 * must pass a golden-set eval before becoming default. Prompts live above the
 * gateway; only adapters see a vendor SDK.
 */

export const DETECTION_VERSION = 'garment-detect@1';
export const MULTI_DETECTION_VERSION = 'garment-detect-multi@1';
export const EXTRACTION_PROMPT_VERSION = 'garment-extract@2';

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

/**
 * Multi-detection: locate EVERY distinct wearable garment in one image (a
 * full-body photo commonly shows several). Assessment only — no attributes.
 */
export const MULTI_DETECTION_PROMPT =
  'You are a garment detector. Find EVERY distinct wearable garment visible in ' +
  'the image — a full-body photo typically shows several (e.g. a top, trousers, ' +
  'shoes, a jacket, a bag). For each garment return a tight bounding box that ' +
  'encloses just that item, a confidence in [0,1], and a coarse label from: top, ' +
  'bottom, one_piece, outerwear, footwear, accessory, other. Bounding-box ' +
  'coordinates are fractions of the image in [0,1]: x,y is the top-left corner, ' +
  'width,height the size. Do NOT return boxes for skin, hair, background, or ' +
  'non-wearable objects. Do not merge two garments into one box; list them ' +
  'separately. If no garment is present, return an empty list.';

export const MULTI_DETECTION_SCHEMA: JsonSchema = {
  type: 'object',
  required: ['garments'],
  properties: {
    garments: {
      type: 'array',
      items: {
        type: 'object',
        required: ['boundingBox', 'confidence'],
        properties: {
          label: { type: 'string' },
          confidence: { type: 'number' },
          boundingBox: {
            type: 'object',
            required: ['x', 'y', 'width', 'height'],
            properties: {
              x: { type: 'number' },
              y: { type: 'number' },
              width: { type: 'number' },
              height: { type: 'number' },
            },
          },
        },
      },
    },
  },
};

/** Stage 3 — extraction: structured attributes for the detected garment. */
export const EXTRACTION_PROMPT =
  'Extract structured attributes for the single garment in the image. For these ' +
  'fields use ONLY the exact allowed values (lowercase, underscores):\n' +
  '- category: top | bottom | one_piece | outerwear | footwear | accessory | undergarment | other\n' +
  '- pattern: solid | striped | checked | floral | graphic | dotted | textured | other\n' +
  '- formality: very_casual | casual | smart_casual | business | formal\n' +
  '- each colors[].family: black | white | gray | beige | brown | red | orange | yellow | green | blue | purple | pink | multi | other\n' +
  '- seasons[]: spring | summer | fall | winter | all_season\n' +
  '- occasions[]: casual | work | formal | active | lounge | evening | special\n' +
  'Also give a short free-text subcategory (e.g. "t-shirt", "blazer"), colors ' +
  '(family + hex), and materials (name + optional percentage). Provide a ' +
  'confidence in [0,1] per attribute. Return null for anything you cannot ' +
  'determine confidently; do not guess brand, size, or condition.';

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
