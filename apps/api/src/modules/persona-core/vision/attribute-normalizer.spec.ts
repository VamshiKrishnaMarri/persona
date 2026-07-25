import { AttributeNormalizer } from './attribute-normalizer';
import type { RawGarmentAttributes } from './contracts';

describe('AttributeNormalizer', () => {
  const normalizer = new AttributeNormalizer();

  it('maps provider vocabulary to canonical RFC 0002 values', () => {
    const raw: RawGarmentAttributes = {
      category: 'top',
      subcategory: 'Oxford Shirt',
      primaryColor: 'Blue',
      colors: [{ name: 'navy', family: 'Blue', hex: '#1F3A5F' }],
      materials: [{ name: 'Cotton', percentage: 100 }],
      pattern: 'solid',
      formality: 'smart casual',
      seasons: ['all season'],
      occasions: ['work', 'casual'],
      confidence: { category: 0.96 },
    };

    const { attributes } = normalizer.normalize(raw);

    expect(attributes.category).toEqual({ value: 'top', confidence: 0.96 });
    expect(attributes.primaryColorFamily?.value).toBe('blue');
    expect(attributes.formality?.value).toBe('smart_casual'); // space → underscore
    expect(attributes.seasons?.value).toEqual(['all_season']); // synonym-normalized
    expect(attributes.colors?.value).toEqual([{ family: 'blue', name: 'navy', hex: '#1f3a5f' }]);
    expect(attributes.materials?.value).toEqual([{ name: 'cotton', percentage: 100 }]);
  });

  it('defaults confidence when the provider omits it', () => {
    const { attributes } = normalizer.normalize({ pattern: 'striped' });
    expect(attributes.pattern).toEqual({ value: 'striped', confidence: 0.5 });
  });

  it('maps an unknown category to other and warns', () => {
    const { attributes, warnings } = normalizer.normalize({ category: 'spaceship' });
    expect(attributes.category?.value).toBe('other');
    expect(warnings.join(' ')).toContain('spaceship');
  });

  it('handles real-model null fields safely (Gemini returns null, not absent)', () => {
    // Reproduces the live-Gemini crash: subcategory:null → null.trim(). Every
    // field null; some arrays carry a null element beside a valid one.
    const raw: RawGarmentAttributes = {
      category: null,
      subcategory: null,
      primaryColor: null,
      pattern: null,
      formality: null,
      colors: [null, { family: 'Blue', name: 'navy' }],
      materials: [null, { name: 'Cotton' }],
      seasons: [null, 'summer'],
      occasions: null,
      confidence: null,
    };

    const { attributes, warnings } = normalizer.normalize(raw);

    // Null == "not provided": omitted, with no bogus "null" warnings.
    expect(attributes.subcategory).toBeUndefined();
    expect(attributes.category).toBeUndefined();
    expect(warnings).toEqual([]);
    // Valid entries sitting next to nulls are still processed.
    expect(attributes.colors?.value).toEqual([{ family: 'blue', name: 'navy' }]);
    expect(attributes.materials?.value).toEqual([{ name: 'cotton' }]);
    expect(attributes.seasons?.value).toEqual(['summer']);
  });

  it('drops unrecognised enum values and colours', () => {
    const { attributes, warnings } = normalizer.normalize({
      pattern: 'psychedelic',
      colors: [{ family: 'ultraviolet' }],
      seasons: ['monsoon'],
    });
    expect(attributes.pattern).toBeUndefined();
    expect(attributes.colors).toBeUndefined();
    expect(attributes.seasons).toBeUndefined();
    expect(warnings.length).toBeGreaterThan(0);
  });

  it('drops invalid hex but keeps a valid colour family', () => {
    const { attributes } = normalizer.normalize({ colors: [{ family: 'red', hex: 'not-a-hex' }] });
    expect(attributes.colors?.value).toEqual([{ family: 'red' }]);
  });
});
