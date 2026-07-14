import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ServerEnv } from '@persona/config';
import { CACHE } from './cache.port';
import { RedisCacheAdapter } from './redis-cache.adapter';

/**
 * Binds the {@link CACHE} token to the Redis adapter, configured from the
 * validated environment. Global so any module can inject the cache without
 * re-importing (docs/0018-caching-strategy.md).
 */
@Global()
@Module({
  providers: [
    {
      provide: CACHE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<ServerEnv, true>): RedisCacheAdapter =>
        new RedisCacheAdapter(config.get('REDIS_URL', { infer: true })),
    },
  ],
  exports: [CACHE],
})
export class CacheModule {}
