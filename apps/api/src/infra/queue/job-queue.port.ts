/**
 * A minimal background-job boundary (ADR 0011: detection runs off the request
 * path). Callers depend on this port, never on a concrete queue. The in-process
 * adapter runs handlers asynchronously in this process; a BullMQ/Redis adapter
 * replaces it when the queue becomes load-bearing (TECH_DEBT P1-9) — a
 * configuration change, no caller edit.
 */
export interface JobQueue {
  /**
   * Schedule `handler` to run asynchronously, off the caller's stack. Resolves
   * once the job is accepted (not once it completes).
   */
  enqueue(name: string, handler: () => Promise<void>): Promise<void>;
}

/** DI token for {@link JobQueue}. */
export const JOB_QUEUE = Symbol('JOB_QUEUE');
