import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { Redis } from 'ioredis';
import type { CachePort } from './cache.port';

/**
 * Redis-backed {@link CachePort} using ioredis.
 *
 * Connects lazily (mirrors the Prisma "boot without the dependency" posture in
 * docs/0006-backend.md) and fails open: any Redis error degrades to a miss/no-op
 * and is logged, never thrown (docs/0017-error-handling.md §1). The application
 * therefore boots and serves even when Redis is unavailable.
 */
@Injectable()
export class RedisCacheAdapter implements CachePort, OnModuleDestroy {
  private readonly logger = new Logger(RedisCacheAdapter.name);
  private readonly client: Redis;

  constructor(redisUrl: string) {
    this.client = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 1000)),
    });
    this.client.on('error', (err: Error) =>
      this.logger.warn(`Redis connection error: ${err.message}`),
    );
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await this.client.get(key);
      return raw === null ? null : (JSON.parse(raw) as T);
    } catch (err) {
      this.warn('get', key, err);
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    try {
      const raw = JSON.stringify(value);
      if (ttlSeconds !== undefined) {
        await this.client.set(key, raw, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, raw);
      }
    } catch (err) {
      this.warn('set', key, err);
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (err) {
      this.warn('del', key, err);
    }
  }

  async delByPrefix(prefix: string): Promise<void> {
    try {
      const stream = this.client.scanStream({ match: `${prefix}*`, count: 100 });
      for await (const keys of stream) {
        const batch = keys as string[];
        if (batch.length > 0) {
          await this.client.del(...batch);
        }
      }
    } catch (err) {
      this.warn('delByPrefix', prefix, err);
    }
  }

  async ping(): Promise<boolean> {
    try {
      return (await this.client.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.client.quit();
    } catch {
      // Best-effort disconnect on shutdown; nothing actionable if it fails.
    }
  }

  private warn(op: string, key: string, err: unknown): void {
    const message = err instanceof Error ? err.message : String(err);
    this.logger.warn(`cache ${op} failed for "${key}" (failing open): ${message}`);
  }
}
