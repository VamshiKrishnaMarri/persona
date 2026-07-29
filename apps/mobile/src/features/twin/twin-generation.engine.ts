import {
  twinPhaseForStage,
  type CanonicalHuman,
  type TwinPhase,
  type TwinReference,
  type TwinStage,
} from '@persona/types';
import { TwinNotFoundError, type CreateTwinInput, type TwinApi } from './api/twin-api';
import type { TwinReferenceStore } from './twin-reference-store';

/** The full observable state the UI renders. */
export interface TwinEngineState {
  readonly phase: TwinPhase;
  readonly stage: TwinStage | null;
  readonly pct: number;
  readonly message: string;
  readonly canonicalHuman: CanonicalHuman | null;
  readonly reference: TwinReference | null;
  readonly failureReason: string | null;
}

export interface TwinEngineDeps {
  readonly api: TwinApi;
  readonly store: TwinReferenceStore;
  readonly pollIntervalMs?: number;
  readonly maxNetworkRetries?: number;
  /** Injectable delay (tests pass an immediate resolver). */
  readonly wait?: (ms: number) => Promise<void>;
}

const INITIAL: TwinEngineState = {
  phase: 'queued',
  stage: null,
  pct: 0,
  message: '',
  canonicalHuman: null,
  reference: null,
  failureReason: null,
};

const isTerminalStage = (s: TwinStage): boolean => s === 'ready' || s === 'failed';

/**
 * Framework-free engine for the Human-Core generation flow: create → poll →
 * stage progress → CanonicalHuman, with restart-resume, cancel, and
 * network-retry. Kept out of React so it is fully unit-testable; the
 * `useTwinGeneration` hook is a thin subscriber. Provider- and transport-
 * agnostic — it only touches the {@link TwinApi} domain surface.
 */
export class TwinGenerationEngine {
  private state: TwinEngineState = INITIAL;
  private readonly listeners = new Set<(s: TwinEngineState) => void>();
  private readonly pollIntervalMs: number;
  private readonly maxNetworkRetries: number;
  private readonly wait: (ms: number) => Promise<void>;
  private polling = false; // duplicate-poll guard
  private cancelled = false;

  constructor(private readonly deps: TwinEngineDeps) {
    this.pollIntervalMs = deps.pollIntervalMs ?? 2000;
    this.maxNetworkRetries = deps.maxNetworkRetries ?? 4;
    this.wait = deps.wait ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  getState(): TwinEngineState {
    return this.state;
  }

  subscribe(fn: (s: TwinEngineState) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Create a twin and begin polling. */
  async start(input: CreateTwinInput): Promise<void> {
    this.cancelled = false;
    try {
      const reference = await this.deps.api.create(input);
      await this.deps.store.save(reference);
      this.patch({ ...INITIAL, phase: 'queued', reference, message: 'Queued' });
      await this.poll(reference);
    } catch {
      this.patch({
        phase: 'failed',
        failureReason: "Couldn't start generation. Please try again.",
      });
    }
  }

  /** Resume a previously-started generation after an app restart, if one is in flight. */
  async resume(): Promise<boolean> {
    const reference = await this.deps.store.load();
    if (reference === null) return false;
    this.cancelled = false;
    this.patch({ ...INITIAL, phase: 'queued', reference, message: 'Reconnecting…' });
    void this.poll(reference);
    return true;
  }

  /** Stop polling; mark cancelled (local — the server job may still finish). */
  cancel(): void {
    this.cancelled = true;
    if (this.state.phase !== 'completed' && this.state.phase !== 'failed') {
      this.patch({ phase: 'cancelled' });
    }
  }

  private async poll(reference: TwinReference): Promise<void> {
    if (this.polling) return; // duplicate-poll guard
    this.polling = true;
    let retries = 0;
    try {
      while (!this.cancelled) {
        try {
          const status = await this.deps.api.getStatus(reference.jobId);
          retries = 0;
          this.applyStatus(status);
          if (isTerminalStage(status.stage)) break;
          await this.wait(this.pollIntervalMs);
        } catch (err) {
          if (err instanceof TwinNotFoundError) {
            this.patch({
              phase: 'failed',
              stage: 'failed',
              failureReason: 'This twin no longer exists.',
            });
            break;
          }
          retries += 1;
          if (retries > this.maxNetworkRetries) {
            this.patch({
              phase: 'failed',
              failureReason: 'Lost connection. Please check your network and retry.',
            });
            break;
          }
          // transient network error → surface "retrying" and back off
          this.patch({ phase: 'retrying', message: 'Reconnecting…' });
          await this.wait(Math.min(this.pollIntervalMs * retries, 15000));
        }
      }
    } finally {
      this.polling = false;
    }
  }

  private applyStatus(status: {
    stage: TwinStage;
    pct: number;
    message: string;
    canonicalHuman: CanonicalHuman | null;
    failureReason: string | null;
  }): void {
    if (this.cancelled) return;
    this.patch({
      phase: twinPhaseForStage(status.stage),
      stage: status.stage,
      pct: status.pct,
      message: status.message,
      canonicalHuman: status.canonicalHuman,
      failureReason: status.failureReason,
    });
  }

  private patch(next: Partial<TwinEngineState>): void {
    this.state = { ...this.state, ...next };
    for (const fn of this.listeners) fn(this.state);
  }
}
