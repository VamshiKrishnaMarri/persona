import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { InMemoryStorage } from '../src/infra/storage/in-memory-storage';
import { STORAGE } from '../src/infra/storage/storage.port';
import { createTestApp } from './app-fixture';

/** Media upload flow over real HTTP against in-memory fakes (no R2/DB). */
describe('Media uploads (e2e, in-memory)', () => {
  let app: INestApplication;
  let storage: InMemoryStorage;
  let accessToken = '';
  let imageId = '';
  let storageKey = '';

  const http = () => request(app.getHttpServer());
  const auth = (): string => `Bearer ${accessToken}`;

  beforeAll(async () => {
    app = await createTestApp();
    storage = app.get<InMemoryStorage>(STORAGE);
    const res = await http()
      .post('/api/v1/auth/register')
      .send({ email: 'media@example.com', password: 'password123' })
      .expect(201);
    accessToken = res.body.accessToken;
  });
  afterAll(async () => {
    await app.close();
  });

  it('requires authentication', async () => {
    await http().post('/api/v1/media/uploads').send({ contentType: 'image/jpeg' }).expect(401);
  });

  it('rejects an unsupported content type (400 VALIDATION_FAILED)', async () => {
    const res = await http()
      .post('/api/v1/media/uploads')
      .set('authorization', auth())
      .send({ contentType: 'application/pdf' })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('issues a per-user signed upload URL for an allowed type', async () => {
    const res = await http()
      .post('/api/v1/media/uploads')
      .set('authorization', auth())
      .send({ contentType: 'image/jpeg' })
      .expect(201);
    expect(res.body.storageKey).toMatch(/^wardrobe\/[^/]+\/.+\.jpg$/);
    expect(res.body.uploadUrl).toContain('memory://upload/');
    imageId = res.body.imageId;
    storageKey = res.body.storageKey;
  });

  it('completes the upload and issues a download URL', async () => {
    storage.simulateUpload(storageKey, { contentLength: 2048 }); // client PUT the bytes
    await http()
      .post(`/api/v1/media/uploads/${imageId}/complete`)
      .set('authorization', auth())
      .send({ width: 800, height: 600 })
      .expect(201);

    const res = await http()
      .get(`/api/v1/media/${imageId}/download-url`)
      .set('authorization', auth())
      .expect(200);
    expect(res.body.url).toContain('memory://download/');
  });

  it('rejects an oversized upload with 400 (server-side size check)', async () => {
    const created = await http()
      .post('/api/v1/media/uploads')
      .set('authorization', auth())
      .send({ contentType: 'image/jpeg' })
      .expect(201);
    storage.simulateUpload(created.body.storageKey, { contentLength: 16 * 1024 * 1024 });

    const res = await http()
      .post(`/api/v1/media/uploads/${created.body.imageId}/complete`)
      .set('authorization', auth())
      .send({})
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('rejects a non-UUID id with 400', async () => {
    await http()
      .get('/api/v1/media/not-a-uuid/download-url')
      .set('authorization', auth())
      .expect(400);
  });
});
