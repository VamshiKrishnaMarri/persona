import type { AiVisionRequest, IAiGateway } from '@persona/shared';
import { GeminiGarmentDetectionProvider } from './gemini-garment-detection.provider';

function gatewayReturning(garments: unknown): IAiGateway {
  return {
    capabilities: ['vision', 'structured'],
    generateText: async () => ({ text: '', provider: 'stub' }),
    generateStructured: (async () => {
      throw new Error('unused');
    }) as IAiGateway['generateStructured'],
    analyzeImage: (async (_req: AiVisionRequest) => ({
      data: { garments },
      provider: 'gemini',
      model: 'gemini-flash-latest',
      usage: { inputTokens: 10, outputTokens: 20, imageUnits: 1 },
      latencyMs: 12,
    })) as IAiGateway['analyzeImage'],
  };
}

const REF = { storageKey: 'k.jpg', contentType: 'image/jpeg' };

describe('GeminiGarmentDetectionProvider', () => {
  it('parses multiple garments with boxes + labels', async () => {
    const provider = new GeminiGarmentDetectionProvider(
      gatewayReturning([
        {
          label: 'top',
          confidence: 0.9,
          boundingBox: { x: 0.1, y: 0.05, width: 0.5, height: 0.4 },
        },
        {
          label: 'footwear',
          confidence: 0.8,
          boundingBox: { x: 0.3, y: 0.8, width: 0.3, height: 0.15 },
        },
      ]),
    );
    const res = await provider.detect(REF);
    expect(res.garments).toHaveLength(2);
    expect(res.garments[0]?.label).toBe('top');
    expect(res.garments[0]?.confidence).toBeCloseTo(0.9);
    expect(res.provider).toBe('gemini');
  });

  it('clamps out-of-range boxes and trims them to stay in-frame', async () => {
    const provider = new GeminiGarmentDetectionProvider(
      gatewayReturning([
        { label: 'top', confidence: 2, boundingBox: { x: 0.8, y: 0.8, width: 0.9, height: 0.9 } },
      ]),
    );
    const res = await provider.detect(REF);
    const g = res.garments[0];
    expect(g).toBeDefined();
    expect(g?.confidence).toBe(1); // clamped
    // x=0.8, width trimmed to 0.2 so x+width ≤ 1
    expect((g?.boundingBox.x ?? 0) + (g?.boundingBox.width ?? 0)).toBeLessThanOrEqual(1.0001);
  });

  it('drops degenerate (zero-area) boxes and unknown labels become null', async () => {
    const provider = new GeminiGarmentDetectionProvider(
      gatewayReturning([
        {
          label: 'weird',
          confidence: 0.7,
          boundingBox: { x: 0.2, y: 0.2, width: 0.4, height: 0.4 },
        },
        { label: 'top', confidence: 0.5, boundingBox: { x: 0.5, y: 0.5, width: 0, height: 0.3 } }, // degenerate
        {
          label: 'shoes',
          confidence: 0.5,
          boundingBox: { x: 0, y: 0, width: 'nope', height: 0.3 },
        }, // invalid
      ]),
    );
    const res = await provider.detect(REF);
    expect(res.garments).toHaveLength(1);
    expect(res.garments[0]?.label).toBeNull(); // 'weird' not a known label
  });

  it('returns an empty list when the model reports no garments', async () => {
    const provider = new GeminiGarmentDetectionProvider(gatewayReturning([]));
    const res = await provider.detect(REF);
    expect(res.garments).toEqual([]);
  });
});
