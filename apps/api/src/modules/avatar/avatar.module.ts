import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ServerEnv } from '@persona/config';
import { MediaModule } from '../media/media.module';
import { AvatarController } from './avatar.controller';
import { AvatarService } from './avatar.service';
import { AVATAR_REPOSITORY } from './entities/avatar.entity';
import { InMemoryAvatarRepository } from './infra/in-memory-avatar.repository';
import { AvatarValidationService } from './pipeline/validation.service';
import { AvatarPreprocessingService } from './pipeline/preprocessing.service';
import { AvatarReconstructionService } from './pipeline/reconstruction.service';
import { AvatarOptimizationService } from './pipeline/optimization.service';
import { AvatarStorageService } from './storage/avatar-storage.service';
import { AVATAR_PROVIDER, type AvatarProvider } from './providers/avatar-provider.interface';
import { MockAvatarProvider } from './providers/mock.provider';
import { HunyuanAvatarProvider } from './providers/hunyuan.provider';
import { InstantMeshAvatarProvider } from './providers/instantmesh.provider';

/**
 * Avatar (Digital Twin) module. A completely standalone platform capability —
 * it depends only on Media (source photos) + global infra (queue, storage), and
 * is deliberately decoupled from the Stylist/Advisor/Wardrobe so future
 * try-on/shopping features can build on the avatar without coupling here.
 *
 * Two swap points, both pure DI:
 * - `AVATAR_PROVIDER` — the generation backend, selected by `AVATAR_PROVIDER`
 *   config (mock | hunyuan | instantmesh). Business logic never changes.
 * - `AVATAR_REPOSITORY` — persistence. Bound to the in-memory adapter today;
 *   the Prisma adapter (`PrismaAvatarRepository`) is a drop-in once the `avatars`
 *   table is pushed.
 */
@Module({
  imports: [MediaModule],
  controllers: [AvatarController],
  providers: [
    AvatarService,
    AvatarValidationService,
    AvatarPreprocessingService,
    AvatarReconstructionService,
    AvatarOptimizationService,
    AvatarStorageService,
    { provide: AVATAR_REPOSITORY, useClass: InMemoryAvatarRepository },
    {
      provide: AVATAR_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<ServerEnv, true>): AvatarProvider => {
        const provider = config.get('AVATAR_PROVIDER', { infer: true });
        if (provider === 'hunyuan') {
          return new HunyuanAvatarProvider({
            apiKey: config.get('HUNYUAN_API_KEY', { infer: true }),
            endpoint: config.get('HUNYUAN_ENDPOINT', { infer: true }),
          });
        }
        if (provider === 'instantmesh') {
          return new InstantMeshAvatarProvider({
            endpoint: config.get('INSTANTMESH_ENDPOINT', { infer: true }),
          });
        }
        return new MockAvatarProvider();
      },
    },
  ],
  exports: [AvatarService],
})
export class AvatarModule {}
