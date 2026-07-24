import './setup-env';
import { type INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { API_GLOBAL_PREFIX } from '@persona/config';
import { AppModule } from '../src/app.module';
import { CACHE } from '../src/infra/cache/cache.port';
import type { CachePort } from '../src/infra/cache/cache.port';
import { STORAGE } from '../src/infra/storage/storage.port';
import { InMemoryStorage } from '../src/infra/storage/in-memory-storage';
import { PASSWORD_HASHER } from '../src/modules/auth/domain/password-hasher';
import { SESSION_REPOSITORY } from '../src/modules/auth/domain/session.repository';
import { FakePasswordHasher } from '../src/modules/auth/infra/fake-password-hasher';
import { InMemorySessionRepository } from '../src/modules/auth/infra/in-memory-session.repository';
import { WARDROBE_IMAGE_REPOSITORY } from '../src/modules/media/domain/wardrobe-image.repository';
import { InMemoryWardrobeImageRepository } from '../src/modules/media/infra/in-memory-wardrobe-image.repository';
import { WARDROBE_ITEM_REPOSITORY } from '../src/modules/wardrobe/domain/wardrobe-item.repository';
import { InMemoryWardrobeItemRepository } from '../src/modules/wardrobe/infra/in-memory-wardrobe-item.repository';
import { SIZING_REPOSITORY } from '../src/modules/sizing/domain/sizing.repository';
import { InMemorySizingRepository } from '../src/modules/sizing/infra/in-memory-sizing.repository';
import { CONSENT_REPOSITORY } from '../src/modules/users/domain/consent.repository';
import { PROFILE_REPOSITORY } from '../src/modules/users/domain/profile.repository';
import { USER_REPOSITORY } from '../src/modules/users/domain/user.repository';
import {
  InMemoryConsentRepository,
  InMemoryProfileRepository,
  InMemoryUserRepository,
} from '../src/modules/users/infra/in-memory.repositories';

/** A seeded demo size chart so sizing e2e specs have something to recommend against. */
export const DEMO_SIZE_CHART = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Demo Men’s Tops',
  garmentCategory: 'top',
  entries: [
    { label: 'S', ranges: [{ key: 'chest' as const, minCm: 88, maxCm: 96 }] },
    { label: 'M', ranges: [{ key: 'chest' as const, minCm: 96, maxCm: 104 }] },
    { label: 'L', ranges: [{ key: 'chest' as const, minCm: 104, maxCm: 112 }] },
  ],
};

/** A cache that never stores — the auth/media flows don't touch it. */
const noopCache: CachePort = {
  get: async () => null,
  set: async () => undefined,
  del: async () => undefined,
  delByPrefix: async () => undefined,
  ping: async () => true,
};

/**
 * Boots the real HTTP application — global prefix, URI versioning, ValidationPipe,
 * exception filter, guards — with every I/O port (repositories, storage, cache,
 * hasher) replaced by an in-memory fake. So integration tests exercise the entire
 * request path with NO Postgres, Redis, or R2 (docs/0012-development.md).
 */
export async function createTestApp(): Promise<INestApplication> {
  // Environment is configured in ./setup-env (imported before AppModule, since
  // ConfigModule validates at import time).
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(USER_REPOSITORY)
    .useValue(new InMemoryUserRepository())
    .overrideProvider(PROFILE_REPOSITORY)
    .useValue(new InMemoryProfileRepository())
    .overrideProvider(CONSENT_REPOSITORY)
    .useValue(new InMemoryConsentRepository())
    .overrideProvider(SESSION_REPOSITORY)
    .useValue(new InMemorySessionRepository())
    .overrideProvider(PASSWORD_HASHER)
    .useValue(new FakePasswordHasher())
    .overrideProvider(WARDROBE_IMAGE_REPOSITORY)
    .useValue(new InMemoryWardrobeImageRepository())
    .overrideProvider(WARDROBE_ITEM_REPOSITORY)
    .useValue(new InMemoryWardrobeItemRepository())
    .overrideProvider(SIZING_REPOSITORY)
    .useValue(new InMemorySizingRepository([DEMO_SIZE_CHART]))
    .overrideProvider(STORAGE)
    .useValue(new InMemoryStorage())
    .overrideProvider(CACHE)
    .useValue(noopCache)
    .compile();

  const app = moduleRef.createNestApplication({ logger: false });
  app.setGlobalPrefix(API_GLOBAL_PREFIX);
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
  );
  await app.init();
  return app;
}
