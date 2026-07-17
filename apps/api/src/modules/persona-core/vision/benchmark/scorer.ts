import type { NormalizedField } from '../contracts';
import type { ExpectedAttributes } from './golden-dataset';

/** Per-field correctness for one sample. */
export type SampleScore = Record<string, boolean>;

const SCALAR_FIELDS = [
  'category',
  'subcategory',
  'primaryColorFamily',
  'pattern',
  'formality',
] as const;
const SET_FIELDS = ['seasons', 'occasions'] as const;

const setEqual = (a: string[], b: string[]): boolean => {
  if (a.length !== b.length) return false;
  const sb = new Set(b);
  return a.every((x) => sb.has(x));
};

/**
 * Score one sample: compare the normalized attributes the pipeline produced
 * against the golden expectation. Only fields present in `expected` are scored.
 * Scalars are exact-match; `seasons`/`occasions`/`colors` are set-equality
 * (colors compared by family).
 */
export function scoreSample(
  expected: ExpectedAttributes,
  actual: Record<string, NormalizedField<unknown>>,
): SampleScore {
  const score: SampleScore = {};

  for (const field of SCALAR_FIELDS) {
    const want = expected[field];
    if (want === undefined) continue;
    score[field] = actual[field]?.value === want;
  }

  for (const field of SET_FIELDS) {
    const want = expected[field];
    if (want === undefined) continue;
    const got = actual[field]?.value;
    score[field] = Array.isArray(got) && setEqual(want, got as string[]);
  }

  if (expected.colors !== undefined) {
    const got = actual.colors?.value;
    const families = Array.isArray(got)
      ? (got as { family?: string }[]).map((c) => c.family ?? '')
      : [];
    score.colors = setEqual(expected.colors, families);
  }

  return score;
}
