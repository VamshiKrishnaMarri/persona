import type { CanonicalBody, CanonicalHuman } from '@persona/types';
import { type BodyModelProvider, BodyModelUnavailableError } from './body-model.provider';

export interface AnnyBodyModelOptions {
  /** Base URL of the self-hosted twin-worker that runs Anny (Python/GPU). */
  readonly workerUrl?: string;
  readonly timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 4 * 60 * 1000;

/**
 * Anny (NAVER, Apache-2.0) {@link BodyModelProvider} adapter (ADR-002).
 *
 * Anny is a Python/PyTorch parametric body model, so it runs in the self-hosted
 * **twin-worker** (ADR-003), NOT in this Node process. This adapter is the thin
 * boundary: it hands the {@link CanonicalHuman} to the worker and normalises the
 * worker's response into a {@link CanonicalBody}. Until the worker is deployed
 * (Phase 1), an unconfigured adapter fails with {@link BodyModelUnavailableError}
 * so the pipeline degrades gracefully to `failed` (never a 500) — and dev/CI use
 * the mock provider. Only the SOMA (Apache) / MakeHuman-CC0 topologies are used;
 * Anny's optional `smplx` topology (non-commercial) is never requested.
 */
export class AnnyBodyModelProvider implements BodyModelProvider {
  readonly name = 'anny';

  constructor(private readonly options: AnnyBodyModelOptions) {}

  async estimateBody(human: CanonicalHuman): Promise<CanonicalBody> {
    if (this.options.workerUrl === undefined) {
      throw new BodyModelUnavailableError(
        'Anny runs in the twin-worker; set the worker URL (or use AVATAR/BODY provider "mock" in dev).',
      );
    }
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    );
    try {
      const res = await fetch(`${this.options.workerUrl}/body/estimate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ canonicalHuman: human, topology: 'soma' }),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new BodyModelUnavailableError(
          `twin-worker body/estimate failed (${String(res.status)}).`,
        );
      }
      return normalize((await res.json()) as Record<string, unknown>, human);
    } catch (err) {
      if (err instanceof BodyModelUnavailableError) throw err;
      throw new BodyModelUnavailableError(`twin-worker unreachable: ${(err as Error).message}`);
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Map the worker's raw response into the canonical body shape. */
function normalize(raw: Record<string, unknown>, human: CanonicalHuman): CanonicalBody {
  const shapeParams = (raw.shapeParams as Record<string, number> | undefined) ?? {};
  const refined =
    (raw.refinedMeasurements as CanonicalBody['refinedMeasurements'] | undefined) ??
    human.estimatedMeasurements;
  return {
    provider: 'anny',
    modelVersion: typeof raw.modelVersion === 'string' ? raw.modelVersion : 'anny',
    meshFormat: 'glb',
    meshRef: typeof raw.meshRef === 'string' ? raw.meshRef : null,
    shapeParams,
    refinedMeasurements: refined,
    rig: { skeleton: 'anny', boneCount: 163, blendshapeCount: 564 },
    metadata: { topology: 'soma' },
  };
}
