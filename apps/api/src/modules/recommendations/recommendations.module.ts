import { Module } from '@nestjs/common';

/**
 * Recommendations — outfit generation, ranking, and explanations.
 *
 * Boundary: produces recommendations from wardrobe + context + style; invoked
 * by Persona Core, not directly by the client. Status: seam only (M0).
 * See docs/0006-backend.md, docs/0007-ai.md.
 */
@Module({})
export class RecommendationsModule {}
