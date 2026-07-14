import { Module } from '@nestjs/common';

/**
 * Context — real-world signals for a moment (weather, time, calendar).
 *
 * Boundary: aggregates external context providers behind one interface;
 * exposes a snapshot to Persona Core. Status: seam only (M0).
 * See docs/0006-backend.md.
 */
@Module({})
export class ContextModule {}
