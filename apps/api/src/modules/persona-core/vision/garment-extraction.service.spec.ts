import type { ConfigService } from '@nestjs/config';
import type { ServerEnv } from '@persona/config';
import type { BoundingBox } from '@persona/types';
import type { StoragePort } from '../../../infra/storage/storage.port';
import type { WardrobeImage } from '../../media/domain/wardrobe-image.entity';
import type { MediaService } from '../../media/media.service';
import type { AttributeExtractor } from './attribute-extractor';
import { AttributeNormalizer } from './attribute-normalizer';
import type { ImageQualityGate } from './image-quality.gate';
import type { GarmentCropper } from './detection/garment-cropper';
import type { GarmentDetectionProvider } from './detection/garment-detection.provider';
import { GarmentExtractionService } from './garment-extraction.service';

const BOX: BoundingBox = { x: 0.1, y: 0.1, width: 0.4, height: 0.4 };

function image(id: string): WardrobeImage {
  return {
    id,
    userId: 'u1',
    wardrobeItemId: null,
    storageKey: `wardrobe/u1/${id}.jpg`,
    contentType: 'image/jpeg',
    sizeBytes: 2048,
    width: 800,
    height: 1200,
    isPrimary: false,
    position: null,
    status: 'uploaded',
    detectionMeta: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
  };
}

interface Fakes {
  detector: Partial<GarmentDetectionProvider>;
  cropper: Partial<GarmentCropper>;
  extractor: Partial<AttributeExtractor>;
  qualityAcceptable?: boolean;
}

function makeService(f: Fakes): GarmentExtractionService {
  const config = { get: () => true } as unknown as ConfigService<ServerEnv, true>;
  const storage = {
    createDownloadUrl: async (k: string) => `signed://${k}`,
  } as unknown as StoragePort;
  const media = { getImage: async () => image('src') } as unknown as MediaService;
  const quality = {
    assess: () => ({
      acceptable: f.qualityAcceptable ?? true,
      reasons: f.qualityAcceptable === false ? ['too small'] : [],
    }),
  } as unknown as ImageQualityGate;
  return new GarmentExtractionService(
    config,
    storage,
    media,
    quality,
    f.detector as GarmentDetectionProvider,
    f.cropper as GarmentCropper,
    f.extractor as AttributeExtractor,
    new AttributeNormalizer(),
  );
}

const detectorWith = (n: number): Partial<GarmentDetectionProvider> => ({
  detect: async () => ({
    garments: Array.from({ length: n }, (_, i) => ({
      boundingBox: BOX,
      confidence: 0.9 - i * 0.1,
      label: 'top',
    })),
    provider: 'gemini',
    model: 'gemini-flash-latest',
    usage: { inputTokens: 0, outputTokens: 0 },
    latencyMs: 10,
  }),
});

let cropSeq = 0;
const okCropper: Partial<GarmentCropper> = {
  crop: async () => {
    cropSeq += 1;
    return image(`crop-${String(cropSeq)}`);
  },
};

const okExtractor: Partial<AttributeExtractor> = {
  extract: async () => ({
    data: { category: 'top', primaryColor: 'blue', pattern: 'solid' },
    provider: 'gemini',
    model: 'gemini-flash-latest',
    usage: { inputTokens: 0, outputTokens: 0, imageUnits: 1 },
    latencyMs: 10,
  }),
};

describe('GarmentExtractionService', () => {
  beforeEach(() => {
    cropSeq = 0;
  });

  it('detects, crops, and catalogues every garment into independent candidates', async () => {
    const service = makeService({
      detector: detectorWith(3),
      cropper: okCropper,
      extractor: okExtractor,
    });
    const result = await service.extract('u1', 'src');

    expect(result.rejected).toBeNull();
    expect(result.garments).toHaveLength(3);
    // each candidate has its OWN crop image — never merged
    const cropIds = result.garments.map((g) => g.cropImageId);
    expect(new Set(cropIds).size).toBe(3);
    const first = result.garments[0];
    expect(first?.cropUrl).toContain('signed://');
    expect(first?.attributes.category).toEqual({ value: 'top', confidence: expect.any(Number) });
  });

  it('rejects a low-quality source image before any AI call', async () => {
    let detectCalled = false;
    const service = makeService({
      qualityAcceptable: false,
      detector: {
        detect: async () => {
          detectCalled = true;
          return {
            garments: [],
            provider: 'x',
            model: 'y',
            usage: { inputTokens: 0, outputTokens: 0 },
            latencyMs: 0,
          };
        },
      },
      cropper: okCropper,
      extractor: okExtractor,
    });
    const result = await service.extract('u1', 'src');
    expect(result.rejected).toEqual(['too small']);
    expect(result.garments).toHaveLength(0);
    expect(detectCalled).toBe(false);
  });

  it('degrades gracefully (retryable notice, not a crash) when detection is rate-limited', async () => {
    const service = makeService({
      detector: {
        detect: async () => {
          throw new Error('Gemini request failed (429): quota');
        },
      },
      cropper: okCropper,
      extractor: okExtractor,
    });
    const result = await service.extract('u1', 'src');
    expect(result.garments).toHaveLength(0);
    expect(result.rejected?.[0]).toMatch(/try again/i);
  });

  it('drops a garment whose crop fails, keeping the others', async () => {
    let n = 0;
    const flakyCropper: Partial<GarmentCropper> = {
      crop: async () => {
        n += 1;
        return n === 1 ? null : image(`crop-${String(n)}`); // first crop fails
      },
    };
    const service = makeService({
      detector: detectorWith(3),
      cropper: flakyCropper,
      extractor: okExtractor,
    });
    const result = await service.extract('u1', 'src');
    expect(result.garments).toHaveLength(2);
  });

  it('keeps the crop with empty attributes when cataloguing fails (manual fallback)', async () => {
    const failingExtractor: Partial<AttributeExtractor> = {
      extract: async () => {
        throw new Error('429 rate limited');
      },
    };
    const service = makeService({
      detector: detectorWith(1),
      cropper: okCropper,
      extractor: failingExtractor,
    });
    const result = await service.extract('u1', 'src');
    expect(result.garments).toHaveLength(1);
    expect(result.garments[0]?.attributes).toEqual({});
    expect(result.garments[0]?.warnings.length).toBeGreaterThan(0);
  });
});
