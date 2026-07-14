import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * Thin lifecycle wrapper around PrismaClient.
 *
 * We deliberately do NOT eagerly `$connect` on init: PrismaClient connects
 * lazily on first query, so the API boots even when Postgres is unavailable
 * (important for M0 and for fast local starts). We only ensure a clean
 * disconnect on shutdown.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
