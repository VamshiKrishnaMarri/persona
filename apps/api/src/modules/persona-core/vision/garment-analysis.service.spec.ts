import type { ConfigService } from '@nestjs/config';
import { NotFoundError } from '@persona/shared';
import type { ServerEnv } from '@persona/config';
import { InMemoryStorage } from '../../../infra/storage/in-memory-storage';
import type { JobQueue } from '../../../infra/queue/job-queue.port';
import { StubAiGateway } from '../../../infra/ai/stub-ai-gateway';
import { InMemoryWardrobeImageRepository } from '../../media/infra/in-memory-wardrobe-image.repository';
import { MediaService } from '../../media/media.service';
import { InMemoryWardrobeItemRepository } from '../../wardrobe/infra/in-memory-wardrobe-item.repository';
import { WardrobeService } from '../../wardrobe/wardrobe.service';
import { AttributeExtractor } from './attribute-extractor';
import { AttributeNormalizer } from './attribute-normalizer';
import { GarmentAnalysisService } from './garment-analysis.service';
import { GarmentDetector } from './garment-detector';
import { ImageQualityGate } from './image-quality.gate';

// Runs enqueued jobs synchronously so tests are deterministic.
const syncQueue: JobQueue = { enqueue: async (_name, handler) => handler() };
const config = (enabled: boolean): ConfigService<ServerEnv, true> =>
  ({ get: () => enabled }) as unknown as ConfigService<ServerEnv, true>;

interface Meta {
  status: string;
  provenance: { provider: string; normalizationVersion: string; promptVersion: string };
  attributes?: Record<string, { value: unknown; confidence: number }>;
  qualityReasons?: string[];
}

describe('GarmentAnalysisService', () => {
  let storage: InMemoryStorage;
  let images: InMemoryWardrobeImageRepository;
  let items: InMemoryWardrobeItemRepository;
  let media: MediaService;
  let wardrobe: WardrobeService;
  let service: GarmentAnalysisService;
  const USER = 'u1';

  const build = (enabled = true): GarmentAnalysisService => {
    const gateway = new StubAiGateway();
    return new GarmentAnalysisService(
      config(enabled),
      syncQueue,
      media,
      wardrobe,
      new ImageQualityGate(),
      new GarmentDetector(gateway),
      new AttributeExtractor(gateway),
      new AttributeNormalizer(),
    );
  };

  const usableImage = async () => {
    const img = await images.create({
      userId: USER,
      storageKey: `wardrobe/${USER}/x.jpg`,
      contentType: 'image/jpeg',
    });
    await images.markUploaded(img.id, USER, { sizeBytes: 200_000, width: 800, height: 1000 });
    return img;
  };

  beforeEach(() => {
    storage = new InMemoryStorage();
    images = new InMemoryWardrobeImageRepository();
    items = new InMemoryWardrobeItemRepository();
    media = new MediaService(storage, images);
    wardrobe = new WardrobeService(items, images, storage);
    service = build();
  });

  it('produces suggestions with provenance and never touches canonical columns', async () => {
    const item = await items.create({ userId: USER, category: 'other' });
    const img = await usableImage();

    const accepted = await service.requestAnalysis(USER, item.id, img.id);
    expect(accepted.status).toBe('pending');

    const updated = await items.findByIdForUser(item.id, USER);
    const meta = updated?.aiMetadata as Meta;
    expect(meta.status).toBe('suggested');
    expect(meta.provenance.provider).toBe('stub');
    expect(meta.provenance.normalizationVersion).toBe('norm@1');
    expect(meta.attributes?.category?.value).toBe('top');
    expect(meta.attributes?.formality?.value).toBe('smart_casual');

    // Canonical attribute is UNCHANGED — AI never bypasses verification.
    expect(updated?.category).toBe('other');

    const persistedImg = await images.findByIdForUser(img.id, USER);
    expect(persistedImg?.status).toBe('processed');
    expect(
      (persistedImg?.detectionMeta as { detection: { garmentPresent: boolean } }).detection
        .garmentPresent,
    ).toBe(true);
  });

  it('rejects a low-quality image before any inference', async () => {
    const item = await items.create({ userId: USER, category: 'other' });
    const img = await images.create({ userId: USER, storageKey: 'k', contentType: 'image/jpeg' });
    await images.markUploaded(img.id, USER, { sizeBytes: 100 }); // too small

    await service.requestAnalysis(USER, item.id, img.id);

    const meta = (await items.findByIdForUser(item.id, USER))?.aiMetadata as Meta;
    expect(meta.status).toBe('rejected_quality');
    expect(meta.qualityReasons?.length).toBeGreaterThan(0);
  });

  it('404s when the feature flag is off', async () => {
    const disabled = build(false);
    await expect(disabled.requestAnalysis(USER, 'item', 'img')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("404s when the image is not the caller's", async () => {
    const item = await items.create({ userId: USER, category: 'other' });
    await expect(service.requestAnalysis(USER, item.id, 'missing-image')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
