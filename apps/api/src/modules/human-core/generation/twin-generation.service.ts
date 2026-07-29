import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '@persona/shared';
import {
  TWIN_GENERATION_QUEUE,
  type TwinGenerationQueue,
  type TwinGenerationStatus,
} from './twin-generation.queue';

export interface GenerateTwinInput {
  readonly heightCm?: number;
  readonly weightKg?: number;
  readonly images?: readonly { view: string; storageKey: string }[];
}

/**
 * Orchestrates twin generation: mints a twin id, dispatches the job onto the
 * {@link TwinGenerationQueue} (in-process or BullMQ, chosen by config), and
 * exposes pollable status. Knows nothing about which perception/body model runs
 * — that's entirely inside Human Core behind ports.
 */
@Injectable()
export class TwinGenerationService {
  constructor(@Inject(TWIN_GENERATION_QUEUE) private readonly queue: TwinGenerationQueue) {}

  async generate(
    userId: string,
    input: GenerateTwinInput,
  ): Promise<{ twinId: string; jobId: string; driver: string }> {
    const twinId = randomUUID();
    const { jobId } = await this.queue.dispatch({
      twinId,
      userId,
      ...(input.heightCm !== undefined ? { heightCm: input.heightCm } : {}),
      ...(input.weightKg !== undefined ? { weightKg: input.weightKg } : {}),
      images: input.images ?? [],
    });
    return { twinId, jobId, driver: this.queue.driver };
  }

  async status(jobId: string): Promise<TwinGenerationStatus> {
    const status = await this.queue.getStatus(jobId);
    if (status === null) throw new NotFoundError('Generation job not found');
    return status;
  }
}
