import type { Response } from 'express';
import type { CachePort } from '../../infra/cache/cache.port';
import type { PrismaService } from '../../infra/prisma/prisma.service';
import { ReadinessController } from './readiness.controller';

function makeRes(): { res: Response; code: () => number } {
  let statusCode = 0;
  const res = {
    status(code: number) {
      statusCode = code;
      return res;
    },
  } as unknown as Response;
  return { res, code: () => statusCode };
}

function controllerWith(postgresUp: boolean, redisUp: boolean): ReadinessController {
  const prisma = {
    $queryRaw: postgresUp
      ? async () => [{ ok: 1 }]
      : async () => {
          throw new Error('postgres unreachable');
        },
  } as unknown as PrismaService;
  const cache = { ping: async () => redisUp } as unknown as CachePort;
  return new ReadinessController(prisma, cache);
}

describe('ReadinessController', () => {
  it('is healthy (200) when the critical + optional deps are up', async () => {
    const { res, code } = makeRes();
    const body = await controllerWith(true, true).ready(res);
    expect(code()).toBe(200);
    expect(body.status).toBe('healthy');
    expect(body.dependencies.critical.postgres).toBe('up');
    expect(body.dependencies.optional.redis).toBe('up');
  });

  it('is degraded but still ready (200) when only an optional dep (Redis) is down', async () => {
    const { res, code } = makeRes();
    const body = await controllerWith(true, false).ready(res);
    expect(code()).toBe(200);
    expect(body.status).toBe('degraded');
    expect(body.dependencies.optional.redis).toBe('down');
  });

  it('is unavailable (503) when a critical dep (Postgres) is down', async () => {
    const { res, code } = makeRes();
    const body = await controllerWith(false, true).ready(res);
    expect(code()).toBe(503);
    expect(body.status).toBe('unavailable');
    expect(body.dependencies.critical.postgres).toBe('down');
  });
});
