import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, DEMO_SIZE_CHART } from './app-fixture';

/** Body profile + size recommendation over real HTTP against in-memory fakes. */
describe('Sizing (e2e, in-memory)', () => {
  let app: INestApplication;
  let accessToken = '';

  const http = () => request(app.getHttpServer());
  const auth = (): string => `Bearer ${accessToken}`;

  beforeAll(async () => {
    app = await createTestApp();
    const res = await http()
      .post('/api/v1/auth/register')
      .send({ email: 'sizing@example.com', password: 'password123' })
      .expect(201);
    accessToken = res.body.accessToken;
  });
  afterAll(async () => {
    await app.close();
  });

  it('requires authentication', async () => {
    await http().get('/api/v1/sizing/profile').expect(401);
  });

  it('starts with an empty profile', async () => {
    const res = await http().get('/api/v1/sizing/profile').set('authorization', auth()).expect(200);
    expect(res.body.measurements).toEqual([]);
  });

  it('saves and returns a body profile', async () => {
    await http()
      .put('/api/v1/sizing/profile')
      .set('authorization', auth())
      .send({
        heightCm: 178,
        weightKg: 74,
        measurements: [{ key: 'chest', value: 100, source: 'manual' }],
      })
      .expect(200);

    const res = await http().get('/api/v1/sizing/profile').set('authorization', auth()).expect(200);
    expect(res.body.heightCm).toBe(178);
    expect(res.body.measurements).toHaveLength(1);
  });

  it('lists the demo size chart', async () => {
    const res = await http().get('/api/v1/sizing/charts').set('authorization', auth()).expect(200);
    expect(res.body.map((c: { id: string }) => c.id)).toContain(DEMO_SIZE_CHART.id);
  });

  it('recommends a size from explicit measurements', async () => {
    const res = await http()
      .post('/api/v1/sizing/recommend')
      .set('authorization', auth())
      .send({
        chartId: DEMO_SIZE_CHART.id,
        measurements: [{ key: 'chest', value: 100, source: 'manual' }],
      })
      .expect(201);
    expect(res.body.recommendedSize).toBe('M');
    expect(res.body.confidence).toBeGreaterThan(0);
    expect(Array.isArray(res.body.fitNotes)).toBe(true);
    expect(res.body.summary).toContain('M');
  });

  it('recommends from the saved profile when no measurements are supplied', async () => {
    // Profile chest was saved as 100 above → M.
    const res = await http()
      .post('/api/v1/sizing/recommend')
      .set('authorization', auth())
      .send({ chartId: DEMO_SIZE_CHART.id })
      .expect(201);
    expect(res.body.recommendedSize).toBe('M');
  });

  it('recommends for a requested fit style and explains why', async () => {
    const res = await http()
      .post('/api/v1/sizing/recommend')
      .set('authorization', auth())
      .send({
        chartId: DEMO_SIZE_CHART.id,
        fit: 'relaxed',
        measurements: [{ key: 'chest', value: 96, source: 'manual' }],
      })
      .expect(201);
    expect(res.body.fit).toBe('relaxed');
    expect(typeof res.body.explanation).toBe('string');
    expect(res.body.explanation.length).toBeGreaterThan(0);
  });

  it('saves a recommended size onto the profile', async () => {
    const res = await http()
      .post('/api/v1/sizing/recommendations')
      .set('authorization', auth())
      .send({
        chartId: DEMO_SIZE_CHART.id,
        chartName: 'Demo',
        size: 'M',
        fit: 'regular',
        confidence: 0.9,
      })
      .expect(201);
    expect(res.body[DEMO_SIZE_CHART.id]?.size).toBe('M');
    expect(res.body[DEMO_SIZE_CHART.id]?.savedAt).toEqual(expect.any(String));
  });

  it('404s for an unknown chart', async () => {
    await http()
      .post('/api/v1/sizing/recommend')
      .set('authorization', auth())
      .send({ chartId: '22222222-2222-4222-8222-222222222222' })
      .expect(404);
  });

  it('rejects an out-of-range measurement (400)', async () => {
    const res = await http()
      .put('/api/v1/sizing/profile')
      .set('authorization', auth())
      .send({ measurements: [{ key: 'chest', value: 9999, source: 'manual' }] })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
});
