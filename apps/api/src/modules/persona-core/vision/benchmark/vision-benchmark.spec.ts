import { StubAiGateway } from '../../../../infra/ai/stub-ai-gateway';
import { AttributeExtractor } from '../attribute-extractor';
import { AttributeNormalizer } from '../attribute-normalizer';
import { GarmentDetector } from '../garment-detector';
import { parseGoldenDataset } from './golden-dataset';
import { VisionBenchmark } from './vision-benchmark';

describe('VisionBenchmark + golden dataset', () => {
  const gateway = new StubAiGateway();
  const benchmark = new VisionBenchmark(
    new GarmentDetector(gateway),
    new AttributeExtractor(gateway),
    new AttributeNormalizer(),
  );

  const dataset = parseGoldenDataset([
    {
      id: 's1',
      imageStorageKey: 'golden/s1.jpg',
      contentType: 'image/jpeg',
      expected: {
        category: 'top',
        primaryColorFamily: 'blue',
        colors: ['blue'],
        pattern: 'solid',
        formality: 'smart_casual',
        seasons: ['all_season'],
        occasions: ['work', 'casual'],
      },
    },
    {
      id: 's2',
      imageStorageKey: 'golden/s2.jpg',
      contentType: 'image/jpeg',
      expected: {
        category: 'bottom',
        primaryColorFamily: 'red',
        pattern: 'solid',
        formality: 'casual',
      },
    },
  ]);

  it('parses a valid golden dataset', () => {
    expect(dataset).toHaveLength(2);
    expect(dataset[0]?.expected.category).toBe('top');
  });

  it('rejects a malformed dataset', () => {
    expect(() => parseGoldenDataset('nope')).toThrow();
    expect(() => parseGoldenDataset([{ id: 'x' }])).toThrow();
  });

  it('scores a provider per attribute, with latency and token cost', async () => {
    const report = await benchmark.run(dataset);

    expect(report.provider).toBe('stub');
    expect(report.sampleCount).toBe(2);

    const pattern = report.perAttribute.find((a) => a.attribute === 'pattern');
    const category = report.perAttribute.find((a) => a.attribute === 'category');
    expect(pattern?.accuracy).toBe(1); // stub 'solid' matches both samples
    expect(category?.accuracy).toBe(0.5); // matches s1 (top), not s2 (bottom)

    expect(report.overallAccuracy).toBeGreaterThan(0);
    expect(report.overallAccuracy).toBeLessThan(1);
    expect(report.totalInputTokens).toBeGreaterThan(0);
    expect(report.avgLatencyMs).toBeGreaterThanOrEqual(0);
  });
});
