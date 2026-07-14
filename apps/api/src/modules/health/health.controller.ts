import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { APP_NAME, API_VERSION } from '@persona/config';

interface HealthStatus {
  readonly status: 'ok';
  readonly name: string;
  readonly version: string;
}

/**
 * Liveness endpoint. Deliberately dependency-free so it reports process health
 * without requiring Postgres/Redis, and version-neutral so it stays at
 * `/api/health` (not under `/api/v1`). Readiness (dependency checks) is added
 * when those dependencies become load-bearing (docs/0015-observability.md §5).
 */
@ApiTags('health')
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  @Get()
  @ApiOkResponse({ description: 'Process is alive.' })
  check(): HealthStatus {
    return { status: 'ok', name: APP_NAME, version: API_VERSION };
  }
}
