import { Module } from '@nestjs/common';
import { WARDROBE_IMAGE_REPOSITORY } from './domain/wardrobe-image.repository';
import { PrismaWardrobeImageRepository } from './infra/prisma-wardrobe-image.repository';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';

/**
 * Media — signed upload/download URLs and WardrobeImage references (ADR 0008).
 * Uses the global StoragePort (R2). Independent of Wardrobe: it owns image
 * references only and does not interpret content (docs/0006-backend.md).
 */
@Module({
  controllers: [MediaController],
  providers: [
    MediaService,
    { provide: WARDROBE_IMAGE_REPOSITORY, useClass: PrismaWardrobeImageRepository },
  ],
  // Exported so Wardrobe can link images to items (ADR 0008 — one-directional)
  // and Persona Core can read images + record detection results (ADR 0011).
  exports: [WARDROBE_IMAGE_REPOSITORY, MediaService],
})
export class MediaModule {}
