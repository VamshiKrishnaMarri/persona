import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AI_GATEWAY } from '@persona/shared';
import type { ServerEnv } from '@persona/config';
import { StubAiGateway } from './stub-ai-gateway';

/**
 * Binds {@link AI_GATEWAY} to a provider adapter selected by configuration.
 * Only the deterministic `stub` adapter exists today — the production vision
 * provider is chosen by benchmark (ADR 0011), then added as an adapter here.
 * Global so any module can depend on the gateway capability boundary.
 */
@Global()
@Module({
  providers: [
    StubAiGateway,
    {
      provide: AI_GATEWAY,
      inject: [ConfigService, StubAiGateway],
      useFactory: (config: ConfigService<ServerEnv, true>, stub: StubAiGateway) => {
        const provider = config.get('AI_VISION_PROVIDER', { infer: true });
        if (provider === 'stub') {
          return stub;
        }
        throw new Error(
          `AI_VISION_PROVIDER "${provider}" has no adapter yet — the production ` +
            `vision provider is pending benchmark (ADR 0011). Use 'stub' for now.`,
        );
      },
    },
  ],
  exports: [AI_GATEWAY],
})
export class AiModule {}
