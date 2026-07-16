import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { InMemoryStorage } from '../src/infra/storage/in-memory-storage';
import { STORAGE } from '../src/infra/storage/storage.port';
import { createTestApp } from './app-fixture';

/** Wardrobe CRUD + image linking over real HTTP against in-memory fakes. */
describe('Wardrobe (e2e, in-memory)', () => {
  let app: INestApplication;
  let storage: InMemoryStorage;
  let accessToken = '';
  let itemId = '';

  const http = () => request(app.getHttpServer());
  const auth = (): string => `Bearer ${accessToken}`;

  beforeAll(async () => {
    app = await createTestApp();
    storage = app.get<InMemoryStorage>(STORAGE);
    const res = await http()
      .post('/api/v1/auth/register')
      .send({ email: 'wardrobe@example.com', password: 'password123' })
      .expect(201);
    accessToken = res.body.accessToken;
  });
  afterAll(async () => {
    await app.close();
  });

  it('requires authentication', async () => {
    await http().get('/api/v1/wardrobe/items').expect(401);
  });

  it('rejects an invalid category (400 VALIDATION_FAILED)', async () => {
    const res = await http()
      .post('/api/v1/wardrobe/items')
      .set('authorization', auth())
      .send({ category: 'spaceship' })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('creates an item', async () => {
    const res = await http()
      .post('/api/v1/wardrobe/items')
      .set('authorization', auth())
      .send({
        category: 'top',
        name: 'Blue Oxford',
        seasons: ['spring', 'fall'],
        colors: [{ family: 'blue', isPrimary: true }],
      })
      .expect(201);
    expect(res.body.status).toBe('active');
    expect(res.body.seasons).toEqual(['spring', 'fall']);
    itemId = res.body.id;
  });

  it('lists and gets the item', async () => {
    const list = await http()
      .get('/api/v1/wardrobe/items')
      .set('authorization', auth())
      .expect(200);
    expect(list.body.total).toBe(1);
    expect(list.body.limit).toBe(50);

    const one = await http()
      .get(`/api/v1/wardrobe/items/${itemId}`)
      .set('authorization', auth())
      .expect(200);
    expect(one.body.id).toBe(itemId);
    expect(one.body.images).toEqual([]);
  });

  it('updates the item (favourite + brand)', async () => {
    const res = await http()
      .patch(`/api/v1/wardrobe/items/${itemId}`)
      .set('authorization', auth())
      .send({ isFavorite: true, brand: 'Acme' })
      .expect(200);
    expect(res.body.isFavorite).toBe(true);
    expect(res.body.brand).toBe('Acme');
  });

  it('links an uploaded image to the item', async () => {
    const upload = await http()
      .post('/api/v1/media/uploads')
      .set('authorization', auth())
      .send({ contentType: 'image/jpeg' })
      .expect(201);
    storage.simulateUpload(upload.body.storageKey, { contentLength: 2048 });
    await http()
      .post(`/api/v1/media/uploads/${upload.body.imageId}/complete`)
      .set('authorization', auth())
      .send({})
      .expect(201);

    const linked = await http()
      .post(`/api/v1/wardrobe/items/${itemId}/images`)
      .set('authorization', auth())
      .send({ imageId: upload.body.imageId })
      .expect(200);
    expect(linked.body.images).toHaveLength(1);
    expect(linked.body.images[0].id).toBe(upload.body.imageId);

    await http()
      .delete(`/api/v1/wardrobe/items/${itemId}/images/${upload.body.imageId}`)
      .set('authorization', auth())
      .expect(204);
  });

  it('soft-deletes the item', async () => {
    await http()
      .delete(`/api/v1/wardrobe/items/${itemId}`)
      .set('authorization', auth())
      .expect(204);
    await http().get(`/api/v1/wardrobe/items/${itemId}`).set('authorization', auth()).expect(404);
  });
});
