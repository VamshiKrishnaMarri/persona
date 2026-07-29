import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { TWIN_STAGE_LABELS, type CanonicalHuman, type TwinStage } from '@persona/types';
import { STORAGE } from '../../../infra/storage/storage.port';
import type { StoragePort } from '../../../infra/storage/storage.port';
import { HumanCoreService } from '../human-core.service';
import type {
  TwinGenerationQueue,
  TwinGenerationRequest,
  TwinGenerationStatus,
} from './twin-generation.queue';

/** The pipeline stages this adapter walks (mirrors the Python twin-worker). */
const PIPELINE_STAGES: readonly TwinStage[] = [
  'validating',
  'segmenting',
  'human_parsing',
  'pose_estimation',
  'depth_estimation',
  'body_reconstruction',
  'rigging',
  'exporting',
];

/**
 * In-process {@link TwinGenerationQueue} — runs the Human Core pipeline locally
 * (no Redis, no worker), stepping through the same stages the Python twin-worker
 * emits, producing a {@link CanonicalHuman}, storing it, and exposing pollable
 * status. This proves the whole boundary logic — dispatch → stages →
 * CanonicalHuman → storage → progress → response — in dev/CI, and is the
 * default until the BullMQ + twin-worker deployment takes over by configuration.
 */
@Injectable()
export class InProcessTwinQueue implements TwinGenerationQueue {
  readonly driver = 'in-process';
  private readonly logger = new Logger(InProcessTwinQueue.name);
  private readonly jobs = new Map<string, TwinGenerationStatus>();

  constructor(
    private readonly humanCore: HumanCoreService,
    @Inject(STORAGE) private readonly storage: StoragePort,
  ) {}

  async dispatch(request: TwinGenerationRequest): Promise<{ jobId: string }> {
    const jobId = randomUUID();
    this.set(jobId, request.twinId, 'queued', 0, null, null);
    // Fire-and-forget on the next tick: the request returns immediately with
    // status `queued` (queue semantics), then stages advance observably.
    void Promise.resolve().then(() => this.run(jobId, request));
    return { jobId };
  }

  async getStatus(jobId: string): Promise<TwinGenerationStatus | null> {
    return this.jobs.get(jobId) ?? null;
  }

  private async run(jobId: string, req: TwinGenerationRequest): Promise<void> {
    try {
      let canonicalHuman: CanonicalHuman | null = null;
      for (let i = 0; i < PIPELINE_STAGES.length; i += 1) {
        const stage = PIPELINE_STAGES[i] as TwinStage;
        await new Promise((resolve) => setTimeout(resolve, 0)); // yield so progress streams
        this.set(
          jobId,
          req.twinId,
          stage,
          Math.round((i / PIPELINE_STAGES.length) * 100),
          null,
          null,
        );
        if (stage === 'body_reconstruction') {
          const result = await this.humanCore.reconstruct({
            ...(req.heightCm !== undefined ? { heightCm: req.heightCm } : {}),
            ...(req.weightKg !== undefined ? { weightKg: req.weightKg } : {}),
            images: req.images,
          } as Parameters<HumanCoreService['reconstruct']>[0]);
          canonicalHuman = result.canonicalHuman;
        }
      }
      if (canonicalHuman === null) throw new Error('pipeline produced no CanonicalHuman');

      const ref = `twins/${req.userId}/${req.twinId}/canonical-human.json`;
      await this.storage.putObject(
        ref,
        Buffer.from(JSON.stringify(canonicalHuman)),
        'application/json',
      );
      this.set(jobId, req.twinId, 'ready', 100, ref, canonicalHuman);
      this.logger.log(`twin ${req.twinId} ready (in-process) → ${ref}`);
    } catch (err) {
      this.setFailed(jobId, req.twinId, (err as Error).message);
      this.logger.warn(`twin ${req.twinId} failed: ${(err as Error).message}`);
    }
  }

  private set(
    jobId: string,
    twinId: string,
    stage: TwinStage,
    pct: number,
    canonicalHumanRef: string | null,
    canonicalHuman: CanonicalHuman | null,
  ): void {
    this.jobs.set(jobId, {
      jobId,
      twinId,
      stage,
      pct,
      message: TWIN_STAGE_LABELS[stage],
      canonicalHumanRef,
      canonicalHuman,
      failureReason: null,
    });
  }

  private setFailed(jobId: string, twinId: string, reason: string): void {
    this.jobs.set(jobId, {
      jobId,
      twinId,
      stage: 'failed',
      pct: 100,
      message: TWIN_STAGE_LABELS.failed,
      canonicalHumanRef: null,
      canonicalHuman: null,
      failureReason: reason,
    });
  }
}
