import { recommendSize, registerSizingStrategy } from '@persona/shared';
import type { Measurement, SizeChart } from '@persona/types';

/** A brand men's-tops chart: S/M/L constrained by chest + waist (cm). */
const TOPS_CHART: SizeChart = {
  id: 'chart-1',
  name: 'Acme Men’s Tops',
  garmentCategory: 'top',
  entries: [
    {
      label: 'S',
      ranges: [
        { key: 'chest', minCm: 88, maxCm: 96 },
        { key: 'waist', minCm: 73, maxCm: 81 },
      ],
    },
    {
      label: 'M',
      ranges: [
        { key: 'chest', minCm: 96, maxCm: 104 },
        { key: 'waist', minCm: 81, maxCm: 89 },
      ],
    },
    {
      label: 'L',
      ranges: [
        { key: 'chest', minCm: 104, maxCm: 112 },
        { key: 'waist', minCm: 89, maxCm: 97 },
      ],
    },
  ],
};

const manual = (key: Measurement['key'], value: number): Measurement => ({
  key,
  value,
  source: 'manual',
});

describe('recommendSize', () => {
  it('recommends the size that cleanly contains all measurements', () => {
    const rec = recommendSize([manual('chest', 100), manual('waist', 85)], TOPS_CHART);
    expect(rec.recommendedSize).toBe('M');
    expect(rec.alternateSize).toBeUndefined();
    expect(rec.confidence).toBe(1);
    expect(rec.usedKeys.sort()).toEqual(['chest', 'waist']);
    expect(rec.fitNotes.every((n) => n.fit === 'ideal')).toBe(true);
  });

  it('flags "between sizes" at a boundary and prefers the smaller size', () => {
    const rec = recommendSize([manual('chest', 104), manual('waist', 89)], TOPS_CHART);
    expect(rec.recommendedSize).toBe('M');
    expect(rec.alternateSize).toBe('L');
    expect(rec.summary.toLowerCase()).toContain('between m and l');
  });

  it('recommends the largest size and warns when the body exceeds the chart', () => {
    const rec = recommendSize([manual('chest', 120), manual('waist', 100)], TOPS_CHART);
    expect(rec.recommendedSize).toBe('L');
    expect(rec.fitNotes.some((n) => n.fit === 'tight')).toBe(true);
    expect(rec.confidence).toBeLessThan(1);
  });

  it('recommends the smallest size when the body is below the chart', () => {
    const rec = recommendSize([manual('chest', 80), manual('waist', 68)], TOPS_CHART);
    expect(rec.recommendedSize).toBe('S');
    expect(rec.fitNotes.some((n) => n.fit === 'loose')).toBe(true);
  });

  it('works from partial measurements, with lower confidence for thin coverage', () => {
    const rec = recommendSize([manual('chest', 100)], TOPS_CHART);
    expect(rec.recommendedSize).toBe('M');
    expect(rec.usedKeys).toEqual(['chest']);
    expect(rec.confidence).toBe(0.5); // coverage 1/2 × fit 1 × estConf 1
  });

  it('scales confidence down for low-confidence AI-estimated measurements', () => {
    const estimated: Measurement[] = [
      { key: 'chest', value: 100, source: 'estimated', confidence: 0.4 },
      { key: 'waist', value: 85, source: 'estimated', confidence: 0.4 },
    ];
    const rec = recommendSize(estimated, TOPS_CHART);
    expect(rec.recommendedSize).toBe('M');
    expect(rec.confidence).toBe(0.4);
  });

  it('returns a null recommendation when the chart has no sizes', () => {
    const rec = recommendSize([manual('chest', 100)], { ...TOPS_CHART, entries: [] });
    expect(rec.recommendedSize).toBeNull();
    expect(rec.confidence).toBe(0);
  });

  it('returns a null recommendation when no measurements overlap the chart', () => {
    const rec = recommendSize([manual('inseam', 80)], TOPS_CHART);
    expect(rec.recommendedSize).toBeNull();
    expect(rec.summary.toLowerCase()).toContain('add your measurements');
  });

  it('lets a brand plug in a custom strategy without changing the engine', () => {
    registerSizingStrategy('always-xl', () => ({
      recommendedSize: 'XL',
      fit: 'regular',
      confidence: 1,
      fitNotes: [],
      usedKeys: [],
      summary: 'Brand rule: always XL.',
      explanation: 'Brand rule: always XL.',
    }));
    const rec = recommendSize([manual('chest', 100)], { ...TOPS_CHART, strategy: 'always-xl' });
    expect(rec.recommendedSize).toBe('XL');
    // Default charts are unaffected by another brand's registered strategy.
    expect(recommendSize([manual('chest', 100)], TOPS_CHART).recommendedSize).toBe('M');
  });

  it('adapts the size to the requested fit style at a boundary', () => {
    // chest 96 fits both S (top of range) and M (bottom of range).
    const at = [manual('chest', 96)];
    expect(recommendSize(at, TOPS_CHART, { fit: 'regular' }).recommendedSize).toBe('S');
    expect(recommendSize(at, TOPS_CHART, { fit: 'slim' }).recommendedSize).toBe('S');
    // A relaxed fit prefers the roomier size where the body sits low in the range.
    expect(recommendSize(at, TOPS_CHART, { fit: 'relaxed' }).recommendedSize).toBe('M');
  });

  it('reports the fit and a natural-language explanation', () => {
    const rec = recommendSize([manual('chest', 100), manual('waist', 88)], TOPS_CHART, {
      fit: 'regular',
    });
    expect(rec.fit).toBe('regular');
    expect(rec.explanation).toContain('We recommend M');
    expect(rec.explanation.toLowerCase()).toContain('because');
    // References a real measurement by name.
    expect(rec.explanation.toLowerCase()).toMatch(/chest|waist/);
  });
});
