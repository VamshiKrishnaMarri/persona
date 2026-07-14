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

type CheckState = 'up' | 'down';

interface ReadinessReport {
  readonly status: 'ready' | 'not_ready';
  readonly checks: {
    readonly postgres: CheckState;
    readonly redis: CheckState;
  };
}

/**
 * Readiness probe (docs/0015-observability.md §5). Unlike `/api/health`
 * (liveness, dependency-free), readiness verifies the load-bearing dependencies
 * and returns 503 when any is down, so an orchestrator/LB withholds traffic
 * until the process can actually serve. Version-neutral: `/api/ready`.
 */
@ApiTags('health')
@Controller({ path: 'ready', version: VERSION_NEUTRAL })
export class ReadinessController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE) private readonly cache: CachePort,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Readiness: verify Postgres and Redis are reachable.' })
  @ApiOkResponse({ description: 'All dependencies are reachable.' })
  @ApiServiceUnavailableResponse({ description: 'One or more dependencies are down.' })
  async ready(@Res({ passthrough: true }) res: Response): Promise<ReadinessReport> {
    const [postgres, redis] = await Promise.all([this.checkPostgres(), this.cache.ping()]);
    const ready = postgres && redis;
    res.status(ready ? 200 : 503);
    return {
      status: ready ? 'ready' : 'not_ready',
      checks: { postgres: postgres ? 'up' : 'down', redis: redis ? 'up' : 'down' },
    };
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
