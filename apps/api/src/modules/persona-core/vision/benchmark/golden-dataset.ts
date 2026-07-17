/**
 * Golden evaluation dataset (ADR 0011, Phase 1). A small, hand-labeled set of
 * garment images with their expected canonical attributes. It is the ground
 * truth the benchmark harness scores providers against so the production
 * provider is chosen by data, not assertion. It also gates prompt changes.
 */

/** Expected canonical (RFC 0002) attributes for one sample. Only the fields we score. */
export interface ExpectedAttributes {
  readonly category?: string;
  readonly subcategory?: string;
  readonly primaryColorFamily?: string;
  readonly colors?: string[]; // expected colour families
  readonly pattern?: string;
  readonly formality?: string;
  readonly seasons?: string[];
  readonly occasions?: string[];
}

/** One labeled image. `imageStorageKey` points at an R2 object the adapter reads. */
export interface GoldenSample {
  readonly id: string;
  readonly imageStorageKey: string;
  readonly contentType: string;
  readonly expected: ExpectedAttributes;
}

export type GoldenDataset = GoldenSample[];

const isString = (v: unknown): v is string => typeof v === 'string';
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isString);

/**
 * Validate + narrow raw JSON into a {@link GoldenDataset}. Throws on a malformed
 * dataset so a broken golden file fails the benchmark loudly rather than
 * silently skewing scores.
 */
export function parseGoldenDataset(raw: unknown): GoldenDataset {
  if (!Array.isArray(raw)) {
    throw new Error('Golden dataset must be an array of samples.');
  }
  return raw.map((entry, i) => {
    if (typeof entry !== 'object' || entry === null) {
      throw new Error(`Golden sample ${i} is not an object.`);
    }
    const s = entry as Record<string, unknown>;
    if (!isString(s.id) || !isString(s.imageStorageKey) || !isString(s.contentType)) {
      throw new Error(`Golden sample ${i} is missing id/imageStorageKey/contentType.`);
    }
    if (typeof s.expected !== 'object' || s.expected === null) {
      throw new Error(`Golden sample ${i} is missing "expected".`);
    }
    const e = s.expected as Record<string, unknown>;
    const expected: ExpectedAttributes = {
      ...(isString(e.category) ? { category: e.category } : {}),
      ...(isString(e.subcategory) ? { subcategory: e.subcategory } : {}),
      ...(isString(e.primaryColorFamily) ? { primaryColorFamily: e.primaryColorFamily } : {}),
      ...(isStringArray(e.colors) ? { colors: e.colors } : {}),
      ...(isString(e.pattern) ? { pattern: e.pattern } : {}),
      ...(isString(e.formality) ? { formality: e.formality } : {}),
      ...(isStringArray(e.seasons) ? { seasons: e.seasons } : {}),
      ...(isStringArray(e.occasions) ? { occasions: e.occasions } : {}),
    };
    return { id: s.id, imageStorageKey: s.imageStorageKey, contentType: s.contentType, expected };
  });
}
