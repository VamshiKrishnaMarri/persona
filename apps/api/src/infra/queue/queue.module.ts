import { Global, Module } from '@nestjs/common';
import { InProcessJobQueue } from './in-process-job-queue';
import { JOB_QUEUE } from './job-queue.port';

/**
 * Binds {@link JOB_QUEUE} to the in-process adapter. Global so any module can
 * enqueue background work. Swap to a BullMQ/Redis adapter when the queue
 * becomes load-bearing (ADR 0011, TECH_DEBT P1-9) — a binding change only.
 */
@Global()
@Module({
  providers: [InProcessJobQueue, { provide: JOB_QUEUE, useExisting: InProcessJobQueue }],
  exports: [JOB_QUEUE, InProcessJobQueue],
})
export class QueueModule {}
