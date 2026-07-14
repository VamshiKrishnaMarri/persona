import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './app-fixture';

/**
 * The complete auth + users journey over real HTTP, against in-memory fakes:
 * register → duplicate → login → me → onboarding → consents → refresh (rotation)
 * → logout. This is the same flow that will run against Neon once connected.
 */
describe('Auth + Users journey (e2e, in-memory)', () => {
  let app: INestApplication;
  const creds = { email: 'e2e@example.com', password: 'password123' };
  let accessToken = '';
  let refreshToken = '';

  const http = () => request(app.getHttpServer());
  const auth = (): string => `Bearer ${accessToken}`;

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('registers a new account (201) and returns tokens', async () => {
    const res = await http().post('/api/v1/auth/register').send(creds).expect(201);
    expect(res.body.tokenType).toBe('Bearer');
    expect(res.body.accessToken).toBeTruthy();
    accessToken = res.body.accessToken;
    refreshToken = res.body.refreshToken;
  });

  it('rejects a duplicate email with 409 CONFLICT', async () => {
    const res = await http().post('/api/v1/auth/register').send(creds).expect(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('rejects an invalid registration body with 400 VALIDATION_FAILED', async () => {
    const res = await http()
      .post('/api/v1/auth/register')
      .send({ email: 'not-an-email', password: 'short' })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(Array.isArray(res.body.error.details)).toBe(true);
  });

  it('logs in with correct credentials (200)', async () => {
    const res = await http().post('/api/v1/auth/login').send(creds).expect(200);
    accessToken = res.body.accessToken;
    refreshToken = res.body.refreshToken;
  });

  it('rejects a wrong password with 401', async () => {
    await http()
      .post('/api/v1/auth/login')
      .send({ ...creds, password: 'wrong-password' })
      .expect(401);
  });

  it('blocks /users/me without a token (401) and allows it with one (200)', async () => {
    await http().get('/api/v1/users/me').expect(401);

    const res = await http().get('/api/v1/users/me').set('authorization', auth()).expect(200);
    expect(res.body.email).toBe(creds.email);
    expect(res.body.profile).toBeNull();
  });

  it('completes onboarding: sets the profile and records consents', async () => {
    const res = await http()
      .post('/api/v1/users/me/onboarding')
      .set('authorization', auth())
      .send({
        profile: { displayName: 'E2E', timezone: 'Europe/London' },
        consents: [
          { scope: 'camera', granted: true },
          { scope: 'photos', granted: true },
        ],
      })
      .expect(201);
    expect(res.body.profile.displayName).toBe('E2E');
    expect(res.body.consents).toHaveLength(2);
  });

  it('lists current consents', async () => {
    const res = await http()
      .get('/api/v1/users/me/consents')
      .set('authorization', auth())
      .expect(200);
    const consents = res.body as { scope: string; granted: boolean }[];
    expect(consents.find((c) => c.scope === 'camera')?.granted).toBe(true);
  });

  it('rotates tokens on refresh and invalidates the old refresh token', async () => {
    const res = await http().post('/api/v1/auth/refresh').send({ refreshToken }).expect(200);
    expect(res.body.refreshToken).not.toBe(refreshToken);
    const previous = refreshToken;
    refreshToken = res.body.refreshToken;
    accessToken = res.body.accessToken;

    await http().post('/api/v1/auth/refresh').send({ refreshToken: previous }).expect(401);
  });

  it('revokes the session on logout', async () => {
    await http().post('/api/v1/auth/logout').send({ refreshToken }).expect(204);
    await http().post('/api/v1/auth/refresh').send({ refreshToken }).expect(401);
  });
});
