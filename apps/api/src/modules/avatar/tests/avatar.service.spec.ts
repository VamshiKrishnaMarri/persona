import { NotFoundError } from '@persona/shared';
import {
  CANONICAL_HUMAN_SCHEMA_VERSION,
  type CanonicalBody,
  type CanonicalHuman,
} from '@persona/types';
import type {
  CreateUploadUrlInput,
  PresignedUpload,
  StoragePort,
  StoredObject,
} from '../../../infra/storage/storage.port';
import { AvatarService } from '../avatar.service';
import { InMemoryAvatarRepository } from '../infra/in-memory-avatar.repository';
import { GlbExporter } from '../exporters/glb.exporter';
import { DefaultMeshAssembler } from '../generators/mesh-assembler';
import { DefaultPreviewRenderer } from '../previews/preview.builder';
import { SvgSpecRasterizer } from '../renderers/svg-spec.rasterizer';
import { AvatarStorageService } from '../storage/avatar-storage.service';
import { AvatarVersionFactory } from '../versions/avatar-version.factory';
import { type AssetExporter, InvalidCanonicalInputError } from '../interfaces/avatar.interfaces';

/** In-memory {@link StoragePort} that records written bytes for assertions. */
class FakeStorage implements StoragePort {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();

  createUploadUrl(input: CreateUploadUrlInput): Promise<PresignedUpload> {
    return Promise.resolve({
      url: `https://upload.test/${input.key}`,
      storageKey: input.key,
      expiresAt: '2099-01-01T00:00:00.000Z',
    });
  }
  createDownloadUrl(key: string): Promise<string> {
    return Promise.resolve(`https://cdn.test/${key}`);
  }
  getObject(key: string): Promise<Buffer | null> {
    return Promise.resolve(this.objects.get(key)?.body ?? null);
  }
  putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    this.objects.set(key, { body, contentType });
    return Promise.resolve();
  }
  head(key: string): Promise<StoredObject | null> {
    const o = this.objects.get(key);
    return Promise.resolve(o ? { contentLength: o.body.length, contentType: o.contentType } : null);
  }
  delete(key: string): Promise<void> {
    this.objects.delete(key);
    return Promise.resolve();
  }
}

const GLB_MAGIC = 0x46546c67; // "glTF"
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function makeHuman(overrides: Partial<CanonicalHuman> = {}): CanonicalHuman {
  return {
    schemaVersion: CANONICAL_HUMAN_SCHEMA_VERSION,
    heightCm: 178,
    weightKg: 74,
    estimatedMeasurements: { chest: { valueCm: 100, confidence: 0.8 } },
    bodyShape: {
      shoulderWidthCm: 46,
      torsoRatio: 0.3,
      legRatio: 0.48,
      bmi: 23.4,
      build: 'average',
    },
    pose: [],
    segmentationRef: null,
    confidence: 0.82,
    metadata: {
      pipelineVersion: 'human-core@1',
      perceptionProvider: 'mock',
      bodyModelProvider: 'anny',
    },
    ...overrides,
  };
}

function makeBody(overrides: Partial<CanonicalBody> = {}): CanonicalBody {
  return {
    provider: 'anny',
    modelVersion: 'anny@1',
    meshFormat: 'glb',
    meshRef: null,
    shapeParams: { shoulderWidth: 46 },
    refinedMeasurements: {},
    rig: { skeleton: 'anny', boneCount: 52, blendshapeCount: 0 },
    metadata: {},
    ...overrides,
  };
}

function makeService(exporter?: AssetExporter): {
  service: AvatarService;
  storage: FakeStorage;
  repo: InMemoryAvatarRepository;
} {
  const storage = new FakeStorage();
  const repo = new InMemoryAvatarRepository();
  const assets = new AvatarStorageService(storage);
  const service = new AvatarService(
    repo,
    new DefaultMeshAssembler(),
    exporter ?? new GlbExporter(),
    new DefaultPreviewRenderer(new SvgSpecRasterizer()),
    assets,
    new AvatarVersionFactory(assets),
  );
  return { service, storage, repo };
}

const USER = 'user-1';

describe('AvatarService (pure output module)', () => {
  // 1. Avatar generation
  it('generates a ready avatar version from canonical inputs', async () => {
    const { service } = makeService();
    const view = await service.generate(USER, makeHuman(), makeBody(), { twinId: 'twin-9' });

    expect(view.status).toBe('ready');
    expect(view.format).toBe('glb');
    expect(view.meshUrl).not.toBeNull();
    expect(view.previewUrl).not.toBeNull();
    expect(view.thumbnailUrl).not.toBeNull();
    expect(view.twinId).toBe('twin-9');
    expect(view.reference).toEqual({ avatarId: view.id, twinId: 'twin-9', version: 1 });
    expect(view.provenance).toMatchObject({
      bodyProvider: 'anny',
      pipelineVersion: 'human-core@1',
    });
  });

  // 2. Version creation
  it('assigns a monotonic version per user starting at 1', async () => {
    const { service } = makeService();
    const v1 = await service.generate(USER, makeHuman(), makeBody());
    const v2 = await service.generate(USER, makeHuman({ heightCm: 180 }), makeBody());

    expect(v1.version).toBe(1);
    expect(v2.version).toBe(2);
    expect(v2.id).not.toBe(v1.id);
  });

  // 3. Preview generation
  it('renders a PNG preview and thumbnail', async () => {
    const { service, storage } = makeService();
    await service.generate(USER, makeHuman(), makeBody());

    const previewKey = [...storage.objects.keys()].find((k) => k.includes('preview-'));
    const thumbKey = [...storage.objects.keys()].find((k) => k.includes('thumb-'));
    expect(previewKey).toBeDefined();
    expect(thumbKey).toBeDefined();
    expect(storage.objects.get(previewKey as string)?.body.subarray(0, 8)).toEqual(PNG_MAGIC);
    expect(storage.objects.get(thumbKey as string)?.body.subarray(0, 8)).toEqual(PNG_MAGIC);
    expect(storage.objects.get(previewKey as string)?.contentType).toBe('image/png');
  });

  // 4. Storage
  it('persists mesh, preview and thumbnail objects with correct content types', async () => {
    const { service, storage } = makeService();
    await service.generate(USER, makeHuman(), makeBody());

    const keys = [...storage.objects.keys()];
    expect(keys.some((k) => k.endsWith('.glb'))).toBe(true);
    expect(keys.filter((k) => k.endsWith('.png'))).toHaveLength(2);
    const meshKey = keys.find((k) => k.endsWith('.glb')) as string;
    expect(storage.objects.get(meshKey)?.contentType).toBe('model/gltf-binary');
    // All objects are namespaced under the user.
    expect(keys.every((k) => k.startsWith(`avatars/${USER}/`))).toBe(true);
  });

  // 5. Export
  it('exports a valid binary glTF (GLB magic + version)', async () => {
    const { service, storage } = makeService();
    await service.generate(USER, makeHuman(), makeBody());

    const meshKey = [...storage.objects.keys()].find((k) => k.endsWith('.glb')) as string;
    const glb = storage.objects.get(meshKey)?.body as Buffer;
    expect(glb.readUInt32LE(0)).toBe(GLB_MAGIC);
    expect(glb.readUInt32LE(4)).toBe(2); // glTF version
    expect(glb.readUInt32LE(8)).toBe(glb.length); // total length header matches bytes
  });

  // 6. Immutable versions
  it('never mutates an existing version when a new one is generated', async () => {
    const { service } = makeService();
    const v1 = await service.generate(USER, makeHuman(), makeBody());
    const v1MeshUrl = v1.meshUrl;
    await service.generate(USER, makeHuman({ heightCm: 165 }), makeBody());

    const v1Again = await service.get(USER, v1.id);
    expect(v1Again.version).toBe(1);
    expect(v1Again.meshUrl).toBe(v1MeshUrl);
    expect(v1Again.createdAt).toBe(v1.createdAt);
  });

  // 7. Failure recovery
  it('leaves no dangling version when export fails', async () => {
    const throwing: AssetExporter = {
      format: 'glb',
      export: () => Promise.reject(new Error('export boom')),
    };
    const { service, repo } = makeService(throwing);

    await expect(service.generate(USER, makeHuman(), makeBody())).rejects.toThrow('export boom');
    expect(await repo.latestForUser(USER)).toBeNull();
    // The consumed version number is not reused (versions stay monotonic).
    expect(await repo.nextVersionForUser(USER)).toBe(2);
  });

  // 8. Duplicate generation
  it('supports regeneration: both versions remain independently retrievable', async () => {
    const { service } = makeService();
    const v1 = await service.generate(USER, makeHuman(), makeBody());
    const v2 = await service.generate(USER, makeHuman({ heightCm: 190 }), makeBody());

    const versions = await service.listVersions(USER);
    expect(versions.map((v) => v.version)).toEqual([2, 1]); // newest first
    expect((await service.get(USER, v1.id)).version).toBe(1);
    expect((await service.get(USER, v2.id)).version).toBe(2);
    expect((await service.getLatest(USER)).id).toBe(v2.id);
  });

  // 9. Invalid CanonicalHuman
  it('rejects an invalid CanonicalHuman without persisting anything', async () => {
    const { service, repo } = makeService();
    await expect(
      service.generate(USER, makeHuman({ heightCm: 0 }), makeBody()),
    ).rejects.toBeInstanceOf(InvalidCanonicalInputError);
    expect(await repo.latestForUser(USER)).toBeNull();
  });

  // 10. Invalid CanonicalBody
  it('rejects an invalid CanonicalBody without persisting anything', async () => {
    const { service, repo } = makeService();
    await expect(
      service.generate(USER, makeHuman(), makeBody({ provider: '' })),
    ).rejects.toBeInstanceOf(InvalidCanonicalInputError);
    expect(await repo.latestForUser(USER)).toBeNull();
  });

  it('scopes reads to the owner (cross-user access is a not-found)', async () => {
    const { service } = makeService();
    const v1 = await service.generate(USER, makeHuman(), makeBody());
    await expect(service.get('someone-else', v1.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});
