import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ServerEnv } from '@persona/config';
import { STORAGE } from './storage.port';
import { R2StorageAdapter } from './r2-storage.adapter';

/**
 * Binds the {@link STORAGE} token to the Cloudflare R2 adapter, configured from
 * the validated environment. Global so any module can inject storage. R2
 * credentials are optional until the Media slice (docs/0011-roadmap.md); the
 * adapter boots unconfigured and errors only if actually used.
 */
@Global()
@Module({
  providers: [
    {
      provide: STORAGE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<ServerEnv, true>): R2StorageAdapter =>
        new R2StorageAdapter({
          accountId: config.get('R2_ACCOUNT_ID', { infer: true }),
          accessKeyId: config.get('R2_ACCESS_KEY_ID', { infer: true }),
          secretAccessKey: config.get('R2_SECRET_ACCESS_KEY', { infer: true }),
          bucket: config.get('R2_BUCKET', { infer: true }),
          endpoint: config.get('R2_ENDPOINT', { infer: true }),
        }),
    },
  ],
  exports: [STORAGE],
})
export class StorageModule {}
