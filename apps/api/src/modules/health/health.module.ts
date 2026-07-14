import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { ReadinessController } from './readiness.controller';

/**
 * Operational surface for the platform and orchestrators:
 * `/api/health` (liveness, dependency-free) and `/api/ready` (readiness —
 * verifies Postgres + Redis). See docs/0015-observability.md §5.
 */
@Module({
  controllers: [HealthController, ReadinessController],
})
export class HealthModule {}
