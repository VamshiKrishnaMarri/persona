import { Module } from '@nestjs/common';
import { WardrobeModule } from '../wardrobe/wardrobe.module';
import { AdvisorController } from './advisor.controller';
import { AdvisorService } from './advisor.service';

/**
 * AI Fashion Advisor (Phase 3+) — the companion's brain. Reads the wardrobe via
 * {@link WardrobeService} (read-only, no CRUD changes) and reasons through the
 * global `AI_GATEWAY` boundary, so the provider stays swappable. The Stylist's
 * "dress from what you own" behaviour is now the advisor's `wardrobe` strategy;
 * prompt logic lives in `advisor.prompt.ts`, never in the controller.
 */
@Module({
  imports: [WardrobeModule],
  controllers: [AdvisorController],
  providers: [AdvisorService],
  exports: [AdvisorService],
})
export class AdvisorModule {}
