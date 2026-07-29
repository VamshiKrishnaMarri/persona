import { InMemoryStorage } from '../../../infra/storage/in-memory-storage';
import { HumanCoreService } from '../human-core.service';
import { MockPerceptionProvider } from '../perception/mock.perception.provider';
import { MockBodyModelProvider } from '../body/mock.body-model.provider';
import { InProcessTwinQueue } from '../generation/in-process-twin.queue';
import { TwinGenerationService } from '../generation/twin-generation.service';

/** Poll a job's status until terminal (ready/failed) or timeout. */
async function waitTerminal(queue: InProcessTwinQueue, jobId: string) {
  for (let i = 0; i < 50; i += 1) {
    const s = await queue.getStatus(jobId);
    if (s !== null && (s.stage === 'ready' || s.stage === 'failed')) return s;
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error('job did not settle');
}

function build() {
  const storage = new InMemoryStorage();
  const humanCore = new HumanCoreService(new MockPerceptionProvider(), new MockBodyModelProvider());
  const queue = new InProcessTwinQueue(humanCore, storage);
  const service = new TwinGenerationService(queue);
  return { storage, queue, service };
}

describe('Twin generation execution boundary (in-process)', () => {
  it('dispatches, runs the stages, produces a CanonicalHuman, and stores it', async () => {
    const { storage, queue, service } = build();
    const { twinId, jobId, driver } = await service.generate('u1', { heightCm: 178, weightKg: 74 });
    expect(driver).toBe('in-process');
    expect(twinId).toBeTruthy();

    const status = await waitTerminal(queue, jobId);
    expect(status.stage).toBe('ready');
    expect(status.pct).toBe(100);

    // CanonicalHuman is the result + the source of truth
    expect(status.canonicalHuman).not.toBeNull();
    expect(status.canonicalHuman?.heightCm).toBe(178);
    expect(status.canonicalHuman?.metadata.bodyModelProvider).toBe('mock');

    // and it was persisted (storage-by-key)
    expect(status.canonicalHumanRef).toBe(`twins/u1/${twinId}/canonical-human.json`);
    const stored = await storage.getObject(status.canonicalHumanRef as string);
    expect(stored).not.toBeNull();
    const parsed = JSON.parse((stored as Buffer).toString()) as { heightCm: number };
    expect(parsed.heightCm).toBe(178);
  });

  it('dispatch returns immediately (job starts queued) then progresses', async () => {
    const { queue, service } = build();
    const { jobId } = await service.generate('u1', { heightCm: 170 });
    const first = await queue.getStatus(jobId);
    expect(first).not.toBeNull();
    expect(['queued', 'validating', 'segmenting']).toContain(first?.stage); // early stage
    const done = await waitTerminal(queue, jobId);
    expect(done.stage).toBe('ready');
  });

  it('status for an unknown job throws NotFound (via the service)', async () => {
    const { service } = build();
    await expect(service.status('nope')).rejects.toThrow();
  });

  it('swapping the body model changes provenance, not the boundary contract', async () => {
    const storage = new InMemoryStorage();
    // A different body model behind the same port.
    const humanCore = new HumanCoreService(new MockPerceptionProvider(), {
      name: 'alt-model',
      estimateBody: async () => ({
        provider: 'alt-model',
        modelVersion: 'alt@1',
        meshFormat: 'glb',
        meshRef: null,
        shapeParams: {},
        refinedMeasurements: {},
        rig: null,
        metadata: {},
      }),
    });
    const queue = new InProcessTwinQueue(humanCore, storage);
    const { jobId } = await new TwinGenerationService(queue).generate('u1', { heightCm: 180 });
    const status = await waitTerminal(queue, jobId);
    expect(status.stage).toBe('ready');
    expect(status.canonicalHuman?.metadata.bodyModelProvider).toBe('alt-model'); // provider swapped
    expect(status.canonicalHuman?.heightCm).toBe(180); // same contract
  });
});
