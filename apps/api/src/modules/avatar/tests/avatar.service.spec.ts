import sharp from 'sharp';
import type { CreateAvatarRequest } from '@persona/types';
import { InMemoryStorage } from '../../../infra/storage/in-memory-storage';
import type { JobQueue } from '../../../infra/queue/job-queue.port';
import type { WardrobeImage } from '../../media/domain/wardrobe-image.entity';
import type { MediaService } from '../../media/media.service';
import { AvatarService } from '../avatar.service';
import { InMemoryAvatarRepository } from '../infra/in-memory-avatar.repository';
import { AvatarValidationService } from '../pipeline/validation.service';
import { AvatarPreprocessingService } from '../pipeline/preprocessing.service';
import { AvatarReconstructionService } from '../pipeline/reconstruction.service';
import { AvatarOptimizationService } from '../pipeline/optimization.service';
import { AvatarStorageService } from '../storage/avatar-storage.service';
import { MockAvatarProvider } from '../providers/mock.provider';
import { AvatarProviderError, type AvatarProvider } from '../providers/avatar-provider.interface';

/** A JobQueue that runs the handler inline + awaits it, so tests see terminal state. */
const inlineQueue: JobQueue = {
  enqueue: async (_n, h) => {
    await h();
  },
};

/** Build a WardrobeImage record for a source photo. */
function srcImage(id: string, over: Partial<WardrobeImage> = {}): WardrobeImage {
  return {
    id,
    userId: 'u1',
    wardrobeItemId: null,
    storageKey: `src/${id}.jpg`,
    contentType: 'image/jpeg',
    sizeBytes: 500_000,
    width: 800,
    height: 1200,
    isPrimary: false,
    position: null,
    status: 'uploaded',
    detectionMeta: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    ...over,
  };
}

interface Harness {
  service: AvatarService;
  repo: InMemoryAvatarRepository;
  storage: InMemoryStorage;
}

async function makeHarness(
  opts: { provider?: AvatarProvider; images?: Record<string, WardrobeImage> } = {},
): Promise<Harness> {
  const storage = new InMemoryStorage();
  // Put real JPEG bytes behind the two source keys so preprocessing (sharp) works.
  const jpeg = await sharp({
    create: { width: 800, height: 1200, channels: 3, background: { r: 120, g: 120, b: 120 } },
  })
    .jpeg()
    .toBuffer();
  await storage.putObject('src/front.jpg', jpeg, 'image/jpeg');
  await storage.putObject('src/side.jpg', jpeg, 'image/jpeg');

  const images: Record<string, WardrobeImage> = opts.images ?? {
    front: srcImage('front', { storageKey: 'src/front.jpg' }),
    side: srcImage('side', { storageKey: 'src/side.jpg' }),
  };
  const media = {
    getImage: async (_uid: string, id: string) => {
      const img = images[id];
      if (img === undefined) throw new Error('image not found');
      return img;
    },
  } as unknown as MediaService;

  const repo = new InMemoryAvatarRepository();
  const reconstruction = new AvatarReconstructionService(opts.provider ?? new MockAvatarProvider());
  const service = new AvatarService(
    inlineQueue,
    repo,
    storage,
    media,
    new AvatarValidationService(),
    new AvatarPreprocessingService(),
    reconstruction,
    new AvatarOptimizationService(),
    new AvatarStorageService(storage),
  );
  return { service, repo, storage };
}

const REQ: CreateAvatarRequest = {
  heightCm: 178,
  weightKg: 74,
  frontImageId: 'front',
  sideImageId: 'side',
};
const GLB_MAGIC = 0x46546c67;

describe('AvatarService', () => {
  it('generates an avatar end-to-end (queue lifecycle → ready with GLB + preview)', async () => {
    const { service, storage } = await makeHarness();
    const created = await service.create('u1', REQ);
    // The create call returns the queued snapshot…
    expect(created.status).toBe('queued');
    expect(created.provider).toBe('mock');

    // …and the (inline) job has advanced it to ready with signed asset URLs.
    const ready = await service.get('u1', created.id);
    expect(ready.status).toBe('ready');
    expect(ready.meshUrl).not.toBeNull();
    expect(ready.previewUrl).not.toBeNull();
    expect(ready.meshFormat).toBe('glb');

    // A real, valid GLB was stored (magic bytes), and the source photos removed.
    const meshKey = `avatars/u1/${created.id}/model-v1.glb`;
    const glb = await storage.getObject(meshKey);
    expect(glb).not.toBeNull();
    expect((glb as Buffer).readUInt32LE(0)).toBe(GLB_MAGIC);
    expect(await storage.getObject('src/front.jpg')).toBeNull(); // temporary input deleted
  });

  it('generates from a SINGLE photo with no height (the default flow)', async () => {
    const { service, storage } = await makeHarness();
    const created = await service.create('u1', { frontImageId: 'front' });
    const ready = await service.get('u1', created.id);
    expect(ready.status).toBe('ready');
    expect(ready.meshUrl).not.toBeNull();
    const glb = await storage.getObject(`avatars/u1/${created.id}/model-v1.glb`);
    expect((glb as Buffer).readUInt32LE(0)).toBe(GLB_MAGIC);
    // the (unused) side photo was never required, so it is still present
    expect(await storage.getObject('src/side.jpg')).not.toBeNull();
  });

  it('records a graceful failure (not a throw) when the provider is unavailable', async () => {
    const failing: AvatarProvider = {
      name: 'boom',
      generateAvatar: async () => {
        throw new AvatarProviderError('down', 'unavailable');
      },
    };
    const { service } = await makeHarness({ provider: failing });
    const created = await service.create('u1', REQ);
    const after = await service.get('u1', created.id);
    expect(after.status).toBe('failed');
    expect(after.failureReason).toMatch(/temporarily unavailable/i);
  });

  it('maps provider timeout/rate-limit to friendly reasons', async () => {
    const timeout: AvatarProvider = {
      name: 'slow',
      generateAvatar: async () => {
        throw new AvatarProviderError('t', 'timeout');
      },
    };
    const { service } = await makeHarness({ provider: timeout });
    const created = await service.create('u1', REQ);
    expect((await service.get('u1', created.id)).failureReason).toMatch(/too long/i);
  });

  it('rejects bad photos in validation without calling the provider', async () => {
    let called = false;
    const spyProvider: AvatarProvider = {
      name: 'spy',
      generateAvatar: async () => {
        called = true;
        return new MockAvatarProvider().generateAvatar({
          userId: 'u1',
          frontImage: Buffer.alloc(0),
          sideImage: Buffer.alloc(0),
          heightCm: 178,
        });
      },
    };
    const tiny = {
      front: srcImage('front', { storageKey: 'src/front.jpg', width: 100, height: 120 }),
      side: srcImage('side', { storageKey: 'src/side.jpg' }),
    };
    const { service } = await makeHarness({ provider: spyProvider, images: tiny });
    const created = await service.create('u1', REQ);
    const after = await service.get('u1', created.id);
    expect(after.status).toBe('failed');
    expect(after.failureReason).toMatch(/low-resolution/i);
    expect(called).toBe(false);
  });

  it('retrieves the latest avatar and supports regenerate (new version)', async () => {
    const { service, storage } = await makeHarness();
    const first = await service.create('u1', REQ);
    // The first run deletes the temporary source photos (as designed), so
    // regenerate uses fresh uploads — model that by re-putting the source bytes.
    const jpeg = await sharp({
      create: { width: 800, height: 1200, channels: 3, background: { r: 120, g: 120, b: 120 } },
    })
      .jpeg()
      .toBuffer();
    await storage.putObject('src/front.jpg', jpeg, 'image/jpeg');
    await storage.putObject('src/side.jpg', jpeg, 'image/jpeg');
    const second = await service.regenerate('u1', REQ);
    const latest = await service.getLatest('u1');
    expect(latest.id).toBe(second.id);
    expect(latest.status).toBe('ready');
    const firstReady = await service.get('u1', first.id);
    expect(firstReady.version).toBe(1);
    const secondReady = await service.get('u1', second.id);
    expect(secondReady.version).toBe(2); // monotonic versioning for regenerate/undo
  });

  it('deletes an avatar and its stored assets', async () => {
    const { service, storage } = await makeHarness();
    const created = await service.create('u1', REQ);
    const meshKey = `avatars/u1/${created.id}/model-v1.glb`;
    expect(await storage.getObject(meshKey)).not.toBeNull();

    await service.remove('u1', created.id);
    expect(await storage.getObject(meshKey)).toBeNull(); // assets removed
    await expect(service.get('u1', created.id)).rejects.toThrow(); // gone
  });

  it("scopes by user — a stranger can't read or delete your avatar", async () => {
    const { service } = await makeHarness();
    const created = await service.create('u1', REQ);
    await expect(service.get('u2', created.id)).rejects.toThrow();
    await expect(service.remove('u2', created.id)).rejects.toThrow();
  });
});
