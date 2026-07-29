import { Queue, QueueEvents } from 'bullmq';
import { Logger } from '@nestjs/common';
import {
  TWIN_STAGE_LABELS,
  type CanonicalHuman,
  type TwinProgress,
  type TwinStage,
} from '@persona/types';
import type {
  TwinGenerationQueue,
  TwinGenerationRequest,
  TwinGenerationStatus,
} from './twin-generation.queue';

const QUEUE_NAME = process.env.TWIN_QUEUE ?? 'twin-generate';

/**
 * Production {@link TwinGenerationQueue} — hands `twin.generate` jobs to the
 * self-hosted Python **twin-worker** over **BullMQ/Redis** (docs/0024 ADR-003/007).
 * The worker runs the real pipeline and streams `TwinProgress`; this adapter
 * mirrors progress/completion into a local status map the API polls. Selected by
 * `QUEUE_DRIVER=bullmq` (needs `REDIS_URL`); otherwise the in-process adapter runs.
 * Callers never know which adapter is active.
 */
export class BullMqTwinQueue implements TwinGenerationQueue {
  readonly driver = 'bullmq';
  private readonly logger = new Logger(BullMqTwinQueue.name);
  private readonly queue: Queue;
  private readonly events: QueueEvents;
  private readonly status = new Map<string, TwinGenerationStatus>();

  constructor(redisUrl: string) {
    const connection = { url: redisUrl };
    this.queue = new Queue(QUEUE_NAME, { connection });
    this.events = new QueueEvents(QUEUE_NAME, { connection });
    this.events.on('progress', ({ jobId, data }) => this.onProgress(jobId, data as unknown));
    this.events.on('completed', ({ jobId, returnvalue }) =>
      this.onCompleted(jobId, returnvalue as unknown),
    );
    this.events.on('failed', ({ jobId, failedReason }) => this.onFailed(jobId, failedReason));
  }

  async dispatch(request: TwinGenerationRequest): Promise<{ jobId: string }> {
    const job = await this.queue.add('generate', request, {
      attempts: 2,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 100,
      removeOnFail: 100,
    });
    const jobId = job.id ?? request.twinId;
    this.put(jobId, request.twinId, 'queued', 0, null, null);
    return { jobId };
  }

  async getStatus(jobId: string): Promise<TwinGenerationStatus | null> {
    return this.status.get(jobId) ?? null;
  }

  private onProgress(jobId: string, data: unknown): void {
    const p = data as Partial<TwinProgress> | undefined;
    const existing = this.status.get(jobId);
    if (p?.stage === undefined || existing === undefined) return;
    this.put(
      jobId,
      existing.twinId,
      p.stage,
      p.pct ?? existing.pct,
      existing.canonicalHumanRef,
      existing.canonicalHuman,
    );
  }

  private onCompleted(jobId: string, ret: unknown): void {
    const existing = this.status.get(jobId);
    const r = ret as { canonicalHuman?: CanonicalHuman; storageKey?: string } | undefined;
    this.put(
      jobId,
      existing?.twinId ?? 'unknown',
      'ready',
      100,
      r?.storageKey ?? null,
      r?.canonicalHuman ?? null,
    );
  }

  private onFailed(jobId: string, reason: string): void {
    const existing = this.status.get(jobId);
    this.status.set(jobId, {
      jobId,
      twinId: existing?.twinId ?? 'unknown',
      stage: 'failed',
      pct: 100,
      message: TWIN_STAGE_LABELS.failed,
      canonicalHumanRef: null,
      canonicalHuman: null,
      failureReason: reason,
    });
    this.logger.warn(`twin job ${jobId} failed: ${reason}`);
  }

  private put(
    jobId: string,
    twinId: string,
    stage: TwinStage,
    pct: number,
    ref: string | null,
    human: CanonicalHuman | null,
  ): void {
    this.status.set(jobId, {
      jobId,
      twinId,
      stage,
      pct,
      message: TWIN_STAGE_LABELS[stage],
      canonicalHumanRef: ref,
      canonicalHuman: human,
      failureReason: null,
    });
  }
}
