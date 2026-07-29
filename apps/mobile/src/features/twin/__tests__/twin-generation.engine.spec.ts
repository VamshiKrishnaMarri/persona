import type { CanonicalHuman, TwinPhase, TwinStage, TwinStatusView } from '@persona/types';
import { TwinGenerationEngine } from '../twin-generation.engine';
import { TwinNotFoundError, type TwinApi } from '../api/twin-api';
import { InMemoryTwinReferenceStore } from '../twin-reference-store';

const CH: CanonicalHuman = {
  schemaVersion: 1,
  heightCm: 178,
  weightKg: 74,
  estimatedMeasurements: { chest: { valueCm: 92, confidence: 0.4 } },
  bodyShape: { shoulderWidthCm: 44, torsoRatio: 0.3, legRatio: 0.47, bmi: 23.4, build: 'average' },
  pose: [],
  segmentationRef: null,
  confidence: 0.4,
  metadata: {
    pipelineVersion: 'human-core@1',
    perceptionProvider: 'mock',
    bodyModelProvider: 'mock',
  },
};

const st = (stage: TwinStage, pct = 0): TwinStatusView => ({
  jobId: 'j1',
  twinId: 't1',
  stage,
  pct,
  message: stage,
  canonicalHuman: stage === 'ready' ? CH : null,
  canonicalHumanRef: stage === 'ready' ? 'twins/u1/t1/canonical-human.json' : null,
  failureReason: stage === 'failed' ? 'reconstruction failed' : null,
});

/** Fake TwinApi: `statuses[i]` (or thrown Error) returned on the i-th getStatus. */
function fakeApi(statuses: (TwinStatusView | Error)[]) {
  const calls = { create: 0, status: 0 };
  let i = 0;
  const api: TwinApi = {
    create: async () => {
      calls.create += 1;
      return { twinId: 't1', jobId: 'j1', createdAt: '2026-01-01T00:00:00Z' };
    },
    getStatus: async () => {
      calls.status += 1;
      const r = statuses[Math.min(i, statuses.length - 1)];
      i += 1;
      if (r instanceof Error) throw r;
      return r as TwinStatusView;
    },
  };
  return { api, calls };
}

const immediate = (): Promise<void> => Promise.resolve();
const flush = async (): Promise<void> => {
  for (let k = 0; k < 50; k += 1) await Promise.resolve();
};

function engineWith(statuses: (TwinStatusView | Error)[], wait = immediate) {
  const { api, calls } = fakeApi(statuses);
  const store = new InMemoryTwinReferenceStore();
  const phases: TwinPhase[] = [];
  const engine = new TwinGenerationEngine({
    api,
    store,
    wait,
    pollIntervalMs: 1,
    maxNetworkRetries: 3,
  });
  engine.subscribe((s) => phases.push(s.phase));
  return { engine, calls, store, phases };
}

describe('TwinGenerationEngine', () => {
  it('creates a twin and stores the reference (twin creation)', async () => {
    const { engine, calls, store } = engineWith([st('ready', 100)]);
    await engine.start({ heightCm: 178 });
    expect(calls.create).toBe(1);
    expect((await store.load())?.jobId).toBe('j1');
    expect(engine.getState().reference?.twinId).toBe('t1');
  });

  it('polls progress and maps stages to phases (polling + stage mapping)', async () => {
    const { engine, phases } = engineWith([
      st('validating', 5),
      st('segmenting', 20),
      st('body_reconstruction', 60),
      st('ready', 100),
    ]);
    await engine.start({ heightCm: 178 });
    expect(engine.getState().stage).toBe('ready');
    expect(phases).toContain('running'); // validating/segmenting/body_reconstruction → running
    expect(phases[phases.length - 1]).toBe('completed');
  });

  it('completes and yields the CanonicalHuman (success flow)', async () => {
    const { engine } = engineWith([st('validating'), st('ready', 100)]);
    await engine.start({ heightCm: 178 });
    const s = engine.getState();
    expect(s.phase).toBe('completed');
    expect(s.pct).toBe(100);
    expect(s.canonicalHuman?.heightCm).toBe(178);
    expect(s.canonicalHuman?.metadata.bodyModelProvider).toBe('mock');
  });

  it('surfaces a server failure (failure flow)', async () => {
    const { engine } = engineWith([st('validating'), st('failed')]);
    await engine.start({ heightCm: 178 });
    expect(engine.getState().phase).toBe('failed');
    expect(engine.getState().failureReason).toMatch(/reconstruction failed/);
  });

  it('recovers from a transient network error (retry + network recovery)', async () => {
    const { engine, phases } = engineWith([
      st('validating'),
      new Error('network down'),
      st('body_reconstruction', 60),
      st('ready', 100),
    ]);
    await engine.start({ heightCm: 178 });
    expect(phases).toContain('retrying'); // the transient error surfaced
    expect(engine.getState().phase).toBe('completed'); // then recovered
  });

  it('fails after exhausting retries', async () => {
    const errs = Array.from({ length: 6 }, () => new Error('offline'));
    const { engine } = engineWith([st('validating'), ...errs]);
    await engine.start({ heightCm: 178 });
    expect(engine.getState().phase).toBe('failed');
    expect(engine.getState().failureReason).toMatch(/connection/i);
  });

  it('resumes an in-flight job after app restart (restart recovery)', async () => {
    const { api, calls } = fakeApi([st('body_reconstruction', 60), st('ready', 100)]);
    const store = new InMemoryTwinReferenceStore();
    await store.save({ twinId: 't1', jobId: 'j1', createdAt: '2026-01-01T00:00:00Z' }); // "before restart"
    const engine = new TwinGenerationEngine({ api, store, wait: immediate, pollIntervalMs: 1 });
    const resumed = await engine.resume();
    await flush();
    expect(resumed).toBe(true);
    expect(calls.status).toBeGreaterThanOrEqual(2);
    expect(engine.getState().phase).toBe('completed');
  });

  it('resume() is a no-op when nothing is in flight', async () => {
    const { api } = fakeApi([st('ready', 100)]);
    const engine = new TwinGenerationEngine({
      api,
      store: new InMemoryTwinReferenceStore(),
      wait: immediate,
    });
    expect(await engine.resume()).toBe(false);
  });

  it('handles an invalid/unknown twinId (404) as terminal', async () => {
    const { engine } = engineWith([st('validating'), new TwinNotFoundError()]);
    await engine.start({ heightCm: 178 });
    expect(engine.getState().phase).toBe('failed');
    expect(engine.getState().failureReason).toMatch(/no longer exists/i);
  });

  it('guards against duplicate polling loops', async () => {
    // Controllable wait: the loop pauses at each wait() until we release it.
    let release: () => void = () => undefined;
    const wait = (): Promise<void> => new Promise((r) => (release = r));
    const { api, calls } = fakeApi([st('validating'), st('ready', 100)]);
    const store = new InMemoryTwinReferenceStore();
    const engine = new TwinGenerationEngine({ api, store, wait });

    void engine.start({ heightCm: 178 }); // getStatus #1 (validating) → paused at wait()
    await flush();
    expect(calls.status).toBe(1);

    void engine.resume(); // a SECOND poll attempt while one is running → must no-op
    await flush();
    expect(calls.status).toBe(1); // still 1 — no duplicate loop

    release(); // advance the single loop → getStatus #2 (ready) → completed
    await flush();
    expect(engine.getState().phase).toBe('completed');
    expect(calls.status).toBe(2); // exactly one loop ran
  });

  it('cancels cleanly mid-flight and stops polling', async () => {
    let release: () => void = () => undefined;
    const wait = (): Promise<void> => new Promise((r) => (release = r));
    const { engine, calls } = engineWith(
      [st('validating'), st('segmenting'), st('ready', 100)],
      wait,
    );
    void engine.start({ heightCm: 178 });
    await flush();
    expect(calls.status).toBe(1);
    engine.cancel();
    release(); // loop wakes, sees cancelled → stops
    await flush();
    expect(engine.getState().phase).toBe('cancelled');
    expect(calls.status).toBe(1); // did not poll again after cancel
  });
});
