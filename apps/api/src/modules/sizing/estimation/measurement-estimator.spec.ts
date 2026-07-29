import type { AiImageRef, AiVisionRequest, IAiGateway } from '@persona/shared';
import { MeasurementEstimator, normalize } from './measurement-estimator';
import type { RawMeasurementEstimate } from './measurement-estimation.prompt';

const IMAGES: AiImageRef[] = [{ storageKey: 'k/front.jpg', contentType: 'image/jpeg' }];

/** A gateway whose analyzeImage returns `data` and records the request. */
function fakeGateway(
  data: RawMeasurementEstimate,
  onRequest?: (r: AiVisionRequest) => void,
): IAiGateway {
  return {
    capabilities: ['vision', 'structured'],
    generateText: async () => ({ text: '', provider: 'stub' }),
    generateStructured: (async () => {
      throw new Error('not used in measurement estimation');
    }) as IAiGateway['generateStructured'],
    analyzeImage: (async (req: AiVisionRequest) => {
      onRequest?.(req);
      return {
        data,
        provider: 'stub',
        model: 'stub-vision',
        usage: { inputTokens: 0, outputTokens: 0, imageUnits: req.images.length },
        latencyMs: 1,
      };
    }) as IAiGateway['analyzeImage'],
  };
}

describe('normalize (measurement estimate → Measurement[])', () => {
  it('keeps returned measurements with confidence and drops uncertain ones', () => {
    const raw: RawMeasurementEstimate = {
      measurements: {
        chest: { valueCm: 100, confidence: 0.8 },
        waist: { valueCm: 85, confidence: 0.6 },
        hip: null, // model was unsure → omitted, not guessed
        inseam: { valueCm: 0 }, // invalid → dropped
      },
      imageQualityScore: 0.7,
      bodyType: 'athletic',
      notes: ['side photo missing'],
    };
    const out = normalize(raw);
    expect(out.measurements).toEqual([
      { key: 'chest', value: 100, source: 'estimated', confidence: 0.8 },
      { key: 'waist', value: 85, source: 'estimated', confidence: 0.6 },
    ]);
    expect(out.imageQuality).toBe(0.7);
    expect(out.bodyType).toBe('athletic');
    expect(out.notes).toEqual(['side photo missing']);
  });

  it('falls back to image quality for a missing per-measurement confidence', () => {
    const out = normalize({ measurements: { chest: { valueCm: 98 } }, imageQualityScore: 0.5 });
    expect(out.measurements[0]?.confidence).toBe(0.5);
  });

  it('clamps confidence into [0,1]', () => {
    const out = normalize({ measurements: { chest: { valueCm: 98, confidence: 5 } } });
    expect(out.measurements[0]?.confidence).toBe(1);
  });
});

describe('MeasurementEstimator', () => {
  it('estimates measurements and reports provider + prompt version', async () => {
    const estimator = new MeasurementEstimator(
      fakeGateway({
        measurements: { chest: { valueCm: 100, confidence: 0.9 } },
        imageQualityScore: 0.8,
      }),
    );
    const est = await estimator.estimate(IMAGES, 180);
    expect(est.measurements).toHaveLength(1);
    expect(est.measurements[0]).toEqual({
      key: 'chest',
      value: 100,
      source: 'estimated',
      confidence: 0.9,
    });
    expect(est.imageQuality).toBe(0.8);
    expect(est.provider).toBe('stub');
    expect(est.promptVersion).toBe('body-measure@1');
  });

  it('passes the stated height into the prompt as a scale reference', async () => {
    let seen: AiVisionRequest | undefined;
    const estimator = new MeasurementEstimator(
      fakeGateway({ measurements: {} }, (r) => (seen = r)),
    );
    await estimator.estimate(IMAGES, 175);
    expect(seen?.prompt).toContain('175 cm');
  });

  it('lowers guidance when no height is supplied', async () => {
    let seen: AiVisionRequest | undefined;
    const estimator = new MeasurementEstimator(
      fakeGateway({ measurements: {} }, (r) => (seen = r)),
    );
    await estimator.estimate(IMAGES);
    expect(seen?.prompt.toLowerCase()).toContain('no height');
  });
});
