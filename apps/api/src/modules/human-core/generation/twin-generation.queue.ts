import type { CanonicalHuman, TwinStage } from '@persona/types';

/** What the caller asks the queue to generate (job payload). */
export interface TwinGenerationRequest {
  readonly twinId: string;
  readonly userId: string;
  readonly heightCm?: number;
  readonly weightKg?: number;
  readonly images: readonly { view: string; storageKey: string }[];
}

/** Live status of a generation job — what the mobile app polls. */
export interface TwinGenerationStatus {
  readonly jobId: string;
  readonly twinId: string;
  readonly stage: TwinStage;
  readonly pct: number;
  readonly message: string;
  /** Storage key of the persisted CanonicalHuman (once `ready`). */
  readonly canonicalHumanRef: string | null;
  /** The source-of-truth result (once `ready`). */
  readonly canonicalHuman: CanonicalHuman | null;
  readonly failureReason: string | null;
}

/**
 * The execution boundary (docs/0024 ADR-003/007). `dispatch` accepts a job and
 * returns immediately (never blocks the request); `getStatus` is polled for
 * stage progress → terminal. Two adapters implement it: an in-process one (dev/
 * CI, runs the pipeline locally) and a BullMQ one (production, hands the job to
 * the self-hosted Python twin-worker over Redis). Selected by config — callers
 * are unaware which one runs.
 */
export interface TwinGenerationQueue {
  readonly driver: string;
  dispatch(request: TwinGenerationRequest): Promise<{ jobId: string }>;
  getStatus(jobId: string): Promise<TwinGenerationStatus | null>;
}

export const TWIN_GENERATION_QUEUE = Symbol('TWIN_GENERATION_QUEUE');
