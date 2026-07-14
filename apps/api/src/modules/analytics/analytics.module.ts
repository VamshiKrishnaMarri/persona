import { Module } from '@nestjs/common';

/**
 * Analytics — product event capture (PostHog).
 *
 * Boundary: provides a typed event-tracking interface; never couples feature
 * logic to the analytics vendor. Status: seam only (M0).
 * See docs/0006-backend.md.
 */
@Module({})
export class AnalyticsModule {}
