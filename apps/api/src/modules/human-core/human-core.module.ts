import { Module } from '@nestjs/common';
import { HumanCoreService } from './human-core.service';
import { PERCEPTION_PROVIDER } from './perception/perception.provider';
import { MockPerceptionProvider } from './perception/mock.perception.provider';
import { BODY_MODEL_PROVIDER, type BodyModelProvider } from './body/body-model.provider';
import { MockBodyModelProvider } from './body/mock.body-model.provider';
import { AnnyBodyModelProvider } from './body/anny.body-model.provider';

/**
 * Human Core — the provider-agnostic Digital Human engine (ADR-011). Emits the
 * `CanonicalHuman` source of truth; the Digital Twin is an OUTPUT built from it.
 *
 * Two swap points, both pure DI:
 * - `PERCEPTION_PROVIDER` — assembles the CanonicalHuman (mock offline; the
 *   twin-worker's real seg/pose/depth stack later).
 * - `BODY_MODEL_PROVIDER` — Anny (via the twin-worker) when `TWIN_WORKER_URL` is
 *   set; otherwise the offline Mock. Swapping the body model NEVER touches a
 *   consumer — they only ever see `CanonicalHuman`.
 */
@Module({
  providers: [
    HumanCoreService,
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
  ],
  exports: [HumanCoreService],
})
export class HumanCoreModule {}
