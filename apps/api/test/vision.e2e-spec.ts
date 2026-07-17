import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { InProcessJobQueue } from '../src/infra/queue/in-process-job-queue';
import { InMemoryStorage } from '../src/infra/storage/in-memory-storage';
import { STORAGE } from '../src/infra/storage/storage.port';
import { createTestApp } from './app-fixture';

/**
 * Vision garment-analysis flow over real HTTP against in-memory fakes + the
 * deterministic stub gateway: analyze → suggestions in aiMetadata → human
 * verification writes canonical columns. (No provider is locked — ADR 0011.)
 */
describe('Vision analysis (e2e, in-memory + stub gateway)', () => {
  let app: INestApplication;
  let storage: InMemoryStorage;
  let queue: InProcessJobQueue;
  let accessToken = '';
  let itemId = '';
  let imageId = '';

  const http = () => request(app.getHttpServer());
  const auth = (): string => `Bearer ${accessToken}`;

  beforeAll(async () => {
    app = await createTestApp();
    storage = app.get<InMemoryStorage>(STORAGE);
    queue = app.get(InProcessJobQueue);

    const reg = await http()
      .post('/api/v1/auth/register')
      .send({ email: 'vision@example.com', password: 'password123' })
      .expect(201);
    accessToken = reg.body.accessToken;

    // Create an item with a deliberately different category to prove the
    // pipeline never writes canonical columns.
    const item = await http()
      .post('/api/v1/wardrobe/items')
      .set('authorization', auth())
      .send({ category: 'other' })
      .expect(201);
    itemId = item.body.id;

    // Upload + complete an image.
    const upload = await http()
      .post('/api/v1/media/uploads')
      .set('authorization', auth())
      .send({ contentType: 'image/jpeg' })
      .expect(201);
    imageId = upload.body.imageId;
    storage.simulateUpload(upload.body.storageKey, { contentLength: 200_000 });
    await http()
      .post(`/api/v1/media/uploads/${imageId}/complete`)
      .set('authorization', auth())
      .send({ width: 800, height: 1000 })
      .expect(201);
  });
  afterAll(async () => {
    await app.close();
  });

  it('queues analysis (202) and produces suggestions with provenance', async () => {
    const res = await http()
      .post('/api/v1/analysis/garment')
      .set('authorization', auth())
      .send({ itemId, imageId })
      .expect(202);
    expect(res.body.status).toBe('pending');

    await queue.settled(); // await the async pipeline

    const item = await http()
      .get(`/api/v1/wardrobe/items/${itemId}`)
      .set('authorization', auth())
      .expect(200);
    expect(item.body.aiMetadata.status).toBe('suggested');
    expect(item.body.aiMetadata.provenance.provider).toBe('stub');
    expect(item.body.aiMetadata.provenance.normalizationVersion).toBe('norm@1');
    expect(item.body.aiMetadata.attributes.category.value).toBe('top');
    // Canonical column is still the manually-created value.
    expect(item.body.category).toBe('other');
  });

  it('applies attributes only through human verification', async () => {
    const verified = await http()
      .post(`/api/v1/wardrobe/items/${itemId}/verify`)
      .set('authorization', auth())
      .send({ category: 'top', formality: 'smart_casual' })
      .expect(200);
    expect(verified.body.category).toBe('top'); // now written to canonical
    expect(verified.body.aiMetadata.status).toBe('verified');
  });

  it('is feature-flagged: unknown item still validates ownership (404)', async () => {
    await http()
      .post('/api/v1/analysis/garment')
      .set('authorization', auth())
      .send({ itemId, imageId: '00000000-0000-0000-0000-000000000000' })
      .expect(404);
  });
});
