import { Injectable, Logger } from '@nestjs/common';
import type { JobQueue } from './job-queue.port';

/**
 * In-process {@link JobQueue}: runs handlers on a microtask, off the request
 * stack, and tracks in-flight work so shutdown and tests can await completion.
 * Not durable across restarts — a BullMQ/Redis adapter replaces it for
 * production (ADR 0011). Errors are logged and swallowed so a failed job never
 * surfaces as a request error.
 */
@Injectable()
export class InProcessJobQueue implements JobQueue {
  private readonly logger = new Logger(InProcessJobQueue.name);
  private readonly inFlight = new Set<Promise<void>>();

  async enqueue(name: string, handler: () => Promise<void>): Promise<void> {
    const task = Promise.resolve()
      .then(() => handler())
      .catch((err: unknown) => {
        this.logger.error(
          `Job "${name}" failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      })
      .finally(() => {
        this.inFlight.delete(task);
      });
    this.inFlight.add(task);
  }

  /** Await all currently in-flight jobs (shutdown drains; tests assert on results). */
  async settled(): Promise<void> {
    await Promise.all([...this.inFlight]);
  }
}
