import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AI_GATEWAY } from '@persona/shared';
import type { IAiGateway } from '@persona/shared';
import type { ServerEnv } from '@persona/config';
import { STORAGE } from '../storage/storage.port';
import type { StoragePort } from '../storage/storage.port';
import { StubAiGateway } from './stub-ai-gateway';
import { GeminiAiGateway } from './gemini-ai-gateway';

/**
 * Binds {@link AI_GATEWAY} to a provider adapter selected by configuration
 * (`AI_VISION_PROVIDER`). `stub` is the deterministic placeholder; `gemini` is
 * the first real vision adapter (requires `GEMINI_API_KEY`). Every adapter sits
 * behind {@link IAiGateway}, so providers stay swappable (docs/0007-ai.md).
 * Global so any module can depend on the gateway capability boundary.
 */
@Global()
@Module({
  providers: [
    StubAiGateway,
    {
      provide: AI_GATEWAY,
      inject: [ConfigService, StubAiGateway, STORAGE],
      useFactory: (
        config: ConfigService<ServerEnv, true>,
        stub: StubAiGateway,
        storage: StoragePort,
      ): IAiGateway => {
        const provider = config.get('AI_VISION_PROVIDER', { infer: true });
        if (provider === 'stub') {
          return stub;
        }
        if (provider === 'gemini') {
          const apiKey = config.get('GEMINI_API_KEY', { infer: true });
          if (apiKey === undefined) {
            throw new Error('AI_VISION_PROVIDER=gemini requires GEMINI_API_KEY to be set.');
          }
          return new GeminiAiGateway({
            apiKey,
            model: config.get('GEMINI_MODEL', { infer: true }),
            storage,
          });
        }
        throw new Error(
          `AI_VISION_PROVIDER "${provider}" has no adapter yet — use 'stub' or 'gemini'.`,
        );
      },
    },
  ],
  exports: [AI_GATEWAY],
})
export class AiModule {}
