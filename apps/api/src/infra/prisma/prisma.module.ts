import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * Global data-access module. Exposes a single PrismaService so feature modules
 * share one connection pool. Global because persistence is a cross-cutting
 * infrastructure concern, not a feature.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
