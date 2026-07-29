import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ServerEnv } from '@persona/config';
import { HumanCoreService } from './human-core.service';
import { PERCEPTION_PROVIDER } from './perception/perception.provider';
import { MockPerceptionProvider } from './perception/mock.perception.provider';
import { BODY_MODEL_PROVIDER, type BodyModelProvider } from './body/body-model.provider';
import { MockBodyModelProvider } from './body/mock.body-model.provider';
import { AnnyBodyModelProvider } from './body/anny.body-model.provider';
import {
  TWIN_GENERATION_QUEUE,
  type TwinGenerationQueue,
} from './generation/twin-generation.queue';
import { InProcessTwinQueue } from './generation/in-process-twin.queue';
import { BullMqTwinQueue } from './generation/bullmq-twin.queue';
import { TwinGenerationService } from './generation/twin-generation.service';
import { TwinGenerationController } from './generation/twin-generation.controller';

/**
 * Human Core — the provider-agnostic Digital Human engine (ADR-011). Emits the
 * `CanonicalHuman` source of truth; the Digital Twin is an OUTPUT built from it.
 *
 * Three swap points, all pure DI (callers never know which is active):
 * - `PERCEPTION_PROVIDER` — assembles the CanonicalHuman (mock offline; real
 *   seg/pose/depth in the twin-worker later).
 * - `BODY_MODEL_PROVIDER` — Anny via the twin-worker when `TWIN_WORKER_URL` is
 *   set; otherwise the offline Mock.
 * - `TWIN_GENERATION_QUEUE` — the execution boundary: BullMQ → Python twin-worker
 *   when `QUEUE_DRIVER=bullmq` (+ `REDIS_URL`); otherwise runs in-process.
 */
@Module({
  controllers: [TwinGenerationController],
  providers: [
    HumanCoreService,
    TwinGenerationService,
    InProcessTwinQueue,
    { provide: PERCEPTION_PROVIDER, useClass: MockPerceptionProvider },
    {
      provide: BODY_MODEL_PROVIDER,
      useFactory: (): BodyModelProvider => {
        const workerUrl = process.env.TWIN_WORKER_URL;
        return workerUrl !== undefined && workerUrl !== ''
          ? new AnnyBodyModelProvider({ workerUrl })
          : new MockBodyModelProvider();
      },
    },
    {
      provide: TWIN_GENERATION_QUEUE,
      inject: [ConfigService, InProcessTwinQueue],
      useFactory: (
        config: ConfigService<ServerEnv, true>,
        inProcess: InProcessTwinQueue,
      ): TwinGenerationQueue => {
        const redisUrl = config.get('REDIS_URL', { infer: true });
        return process.env.QUEUE_DRIVER === 'bullmq' && redisUrl !== undefined
          ? new BullMqTwinQueue(redisUrl)
          : inProcess;
      },
    },
  ],
  exports: [HumanCoreService, TwinGenerationService],
})
export class HumanCoreModule {}
