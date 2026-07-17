import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module';
import { WARDROBE_ITEM_REPOSITORY } from './domain/wardrobe-item.repository';
import { PrismaWardrobeItemRepository } from './infra/prisma-wardrobe-item.repository';
import { WardrobeController } from './wardrobe.controller';
import { WardrobeService } from './wardrobe.service';

/**
 * Wardrobe — system of record for WardrobeItem (RFC 0002, docs/0006-backend.md).
 * The repository port is bound to its Prisma adapter here (ADR 0006). Imports
 * MediaModule to obtain the WardrobeImage repository port so it can link images
 * to items; the dependency is one-directional (Media never imports Wardrobe,
 * ADR 0008). No Vision/recommendation logic — manual attribute entry only.
 */
@Module({
  imports: [MediaModule],
  controllers: [WardrobeController],
  providers: [
    WardrobeService,
    { provide: WARDROBE_ITEM_REPOSITORY, useClass: PrismaWardrobeItemRepository },
  ],
  // Exported so Persona Core can persist analysis suggestions via the service
  // (ADR 0004: write-back through the Wardrobe service; ADR 0011).
  exports: [WardrobeService],
})
export class WardrobeModule {}
