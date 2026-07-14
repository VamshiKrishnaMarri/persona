import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';

/** Operational health/liveness surface for the platform and orchestrators. */
@Module({
  controllers: [HealthController],
})
export class HealthModule {}
