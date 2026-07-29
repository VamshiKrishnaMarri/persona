import { apiFetch, ApiError } from '../../../lib/api-client';
import type { TwinReference, TwinStatusView } from '@persona/types';

/** Inputs the user provides to start a twin (all optional; mock derives from height). */
export interface CreateTwinInput {
  heightCm?: number;
  weightKg?: number;
  images?: { view: string; storageKey: string }[];
}

/** Thrown when a polled job id is unknown (404) — a terminal, non-retryable error. */
export class TwinNotFoundError extends Error {
  constructor() {
    super('Twin generation job not found');
    this.name = 'TwinNotFoundError';
  }
}

/**
 * The ONLY surface the mobile app uses to talk to Human Core. It speaks domain
 * objects ({@link TwinReference}, {@link TwinStatusView}) and knows nothing about
 * providers (mock/Anny/MakeHuman), the queue (BullMQ/in-process), or models.
 * Transport is HTTP polling today; it can become SSE/WebSocket later behind this
 * same shape without touching callers.
 */
export interface TwinApi {
  create(input: CreateTwinInput): Promise<TwinReference>;
  getStatus(jobId: string): Promise<TwinStatusView>;
}

/** Live implementation over the Persona HTTP API. */
export const twinApi: TwinApi = {
  async create(input) {
    const res = await apiFetch<{ twinId: string; jobId: string }>('/human-core/twin', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return { twinId: res.twinId, jobId: res.jobId, createdAt: new Date().toISOString() };
  },
  async getStatus(jobId) {
    try {
      return await apiFetch<TwinStatusView>(`/human-core/twin/${jobId}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) throw new TwinNotFoundError();
      throw err;
    }
  },
};
