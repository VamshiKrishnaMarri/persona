import { Module } from '@nestjs/common';

/**
 * Notifications — push delivery via Firebase Cloud Messaging.
 *
 * Boundary: owns device tokens and outbound push; other modules request sends
 * through its interface. Status: seam only (M0). See docs/0006-backend.md.
 */
@Module({})
export class NotificationsModule {}
