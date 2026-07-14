import { Module } from '@nestjs/common';

/**
 * Media — upload orchestration and object storage (Cloudflare R2).
 *
 * Boundary: issues signed URLs, tracks media metadata; does not interpret
 * image content (that is Wardrobe/Vision). Status: seam only (M0).
 * See docs/0006-backend.md, docs/0010-security.md.
 */
@Module({})
export class MediaModule {}
