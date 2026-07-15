import { Controller, Get, Inject, Res, VERSION_NEUTRAL } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CACHE } from '../../infra/cache/cache.port';
import type { CachePort } from '../../infra/cache/cache.port';
import { PrismaService } from '../../infra/prisma/prisma.service';

type CheckStatus = 'up' | 'down';

/**
 * `healthy`   — every dependency (critical + optional) is up.
 * `degraded`  — all critical dependencies up, but an optional one is down.
 * `unavailable` — a critical dependency is down.
 */
type ReadinessStatus = 'healthy' | 'degraded' | 'unavailable';

interface ReadinessReport {
  readonly status: ReadinessStatus;
  readonly dependencies: {
    /** Down → readiness fails (503). */
    readonly critical: Record<string, CheckStatus>;
    /** Down → reported and readiness is `degraded`, but still ready (200). */
    readonly optional: Record<string, CheckStatus>;
  };
}

interface DependencyCheck {
  readonly name: string;
  readonly critical: boolean;
  readonly probe: () => Promise<boolean>;
}

/**
 * Readiness probe (docs/0015-observability.md §5, ADR 0009). Unlike `/api/health`
 * (liveness, dependency-free), readiness reflects the **production** dependency
 * posture: it fails (503) only when a *critical* dependency is down. Optional
 * dependencies are reported but do not fail readiness until a shipped feature
 * depends on them — Redis is optional today (nothing in the request path uses it
 * yet) and is promoted to critical when caching/queues become load-bearing.
 * Version-neutral: `/api/ready`.
 */
@ApiTags('health')
@Controller({ path: 'ready', version: VERSION_NEUTRAL })
export class ReadinessController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE) private readonly cache: CachePort,
  ) {}

  private readonly checks: readonly DependencyCheck[] = [
    { name: 'postgres', critical: true, probe: () => this.checkPostgres() },
    { name: 'redis', critical: false, probe: () => this.cache.ping() },
  ];

  @Get()
  @ApiOperation({
    summary: 'Readiness: critical dependencies must be up; optional ones are reported.',
  })
  @ApiOkResponse({ description: 'All critical dependencies are up (status healthy or degraded).' })
  @ApiServiceUnavailableResponse({ description: 'A critical dependency is down.' })
  async ready(@Res({ passthrough: true }) res: Response): Promise<ReadinessReport> {
    const results = await Promise.all(
      this.checks.map(async (check) => ({ ...check, up: await check.probe() })),
    );

    const critical: Record<string, CheckStatus> = {};
    const optional: Record<string, CheckStatus> = {};
    let criticalDown = false;
    let optionalDown = false;

    for (const result of results) {
      const state: CheckStatus = result.up ? 'up' : 'down';
      if (result.critical) {
        critical[result.name] = state;
        if (!result.up) criticalDown = true;
      } else {
        optional[result.name] = state;
        if (!result.up) optionalDown = true;
      }
    }

    const status: ReadinessStatus = criticalDown
      ? 'unavailable'
      : optionalDown
        ? 'degraded'
        : 'healthy';
    res.status(criticalDown ? 503 : 200);
    return { status, dependencies: { critical, optional } };
  }

  private async checkPostgres(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
