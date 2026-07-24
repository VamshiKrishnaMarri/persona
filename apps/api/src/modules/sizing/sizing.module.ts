import { Module } from '@nestjs/common';
import { SIZING_REPOSITORY } from './domain/sizing.repository';
import { PrismaSizingRepository } from './infra/prisma-sizing.repository';
import { SizingController } from './sizing.controller';
import { SizingService } from './sizing.service';

/**
 * Sizing (Phase 2 — Avatar MVP). Owns the body profile and turns measurements +
 * a brand size chart into a recommendation via the shared engine (Agent 4). The
 * repository port is bound to its Prisma adapter here (ADR 0006). Brand chart
 * authoring lands with the Brand Portal (Phase 3).
 */
@Module({
  controllers: [SizingController],
  providers: [SizingService, { provide: SIZING_REPOSITORY, useClass: PrismaSizingRepository }],
  exports: [SizingService],
})
export class SizingModule {}
