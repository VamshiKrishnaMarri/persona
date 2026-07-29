import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { parseServerEnv, type ServerEnv } from '@persona/config';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { AiModule } from './infra/ai/ai.module';
import { CacheModule } from './infra/cache/cache.module';
import { PrismaModule } from './infra/prisma/prisma.module';
import { QueueModule } from './infra/queue/queue.module';
import { StorageModule } from './infra/storage/storage.module';
import { HealthModule } from './modules/health/health.module';
import { AuthTokenModule } from './modules/auth/token/auth-token.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { MediaModule } from './modules/media/media.module';
import { WardrobeModule } from './modules/wardrobe/wardrobe.module';
import { SizingModule } from './modules/sizing/sizing.module';
import { AdvisorModule } from './modules/advisor/advisor.module';
import { AvatarModule } from './modules/avatar/avatar.module';
import { HumanCoreModule } from './modules/human-core/human-core.module';
import { RecommendationsModule } from './modules/recommendations/recommendations.module';
import { MemoryModule } from './modules/memory/memory.module';
import { ContextModule } from './modules/context/context.module';
import { PersonaCoreModule } from './modules/persona-core/persona-core.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';

/**
 * Root application module.
 *
 * Environment variables are validated once, at startup, against the schema in
 * @persona/config — the app fails fast on misconfiguration. Cross-cutting
 * infrastructure (logging, rate limiting, cache, storage, the global error
 * filter) is wired here; feature modules own their own boundaries.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
      validate: parseServerEnv,
    }),
    // Structured logging with per-request correlation IDs (docs/0015-observability.md).
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<ServerEnv, true>) => {
        const isDev = config.get('NODE_ENV', { infer: true }) === 'development';
        return {
          pinoHttp: {
            level: config.get('LOG_LEVEL', { infer: true }),
            genReqId: (req: IncomingMessage, res: ServerResponse): string => {
              const header = req.headers['x-request-id'];
              const id = (Array.isArray(header) ? header[0] : header) ?? randomUUID();
              res.setHeader('x-request-id', id);
              return id;
            },
            customProps: () => ({ service: 'api' }),
            redact: {
              paths: [
                'req.headers.authorization',
                'req.headers.cookie',
                'req.body.password',
                'req.body.currentPassword',
                'req.body.refreshToken',
                'res.headers["set-cookie"]',
              ],
              censor: '[redacted]',
            },
            transport: isDev
              ? {
                  target: 'pino-pretty',
                  options: { singleLine: true, translateTime: 'SYS:standard' },
                }
              : undefined,
          },
        };
      },
    }),
    // Rate limiting: 100 requests / 60s by default (docs/0010-security.md).
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    PrismaModule,
    CacheModule,
    StorageModule,
    AiModule,
    QueueModule,
    AuthTokenModule,
    HealthModule,
    // ── MVP feature modules ───────────────────────────────────────────────────
    AuthModule,
    UsersModule,
    // Seams (implemented in later slices — docs/0011-roadmap.md):
    MediaModule,
    WardrobeModule,
    SizingModule,
    AdvisorModule,
    AvatarModule,
    HumanCoreModule,
    RecommendationsModule,
    MemoryModule,
    ContextModule,
    PersonaCoreModule,
    NotificationsModule,
    AnalyticsModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
