import { Module } from '@nestjs/common';

/**
 * Wardrobe — garments detected from user media and their attributes.
 *
 * Boundary: system of record for wardrobe items; consumes Vision results via
 * the AI Gateway. Status: seam only (M0). See docs/0006-backend.md.
 */
@Module({})
export class WardrobeModule {}
