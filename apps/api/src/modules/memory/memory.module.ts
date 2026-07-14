import { Module } from '@nestjs/common';

/**
 * Memory — Persona's long-term understanding of the user.
 *
 * Boundary: stores feedback-derived signals and preferences that personalize
 * future reasoning. Status: seam only (M0). See docs/0006-backend.md.
 */
@Module({})
export class MemoryModule {}
