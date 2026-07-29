import { Injectable } from '@nestjs/common';
import type { CanonicalBody, CanonicalHuman } from '@persona/types';
import type { BodyModelProvider } from './body-model.provider';

export const MOCK_BODY_MODEL_VERSION = 'mock-body@1';

/**
 * Deterministic, offline {@link BodyModelProvider}. Produces a valid
 * {@link CanonicalBody} from a {@link CanonicalHuman} with no external model —
 * so the Human Core pipeline runs, is testable, and is demoable end-to-end in
 * dev/CI before the real Anny model is deployed in the Python worker. It simply
 * echoes the canonical measurements as "refined" and reports a canonical rig;
 * it never invents identity. Real providers replace it by configuration.
 */
@Injectable()
export class MockBodyModelProvider implements BodyModelProvider {
  readonly name = 'mock';

  async estimateBody(human: CanonicalHuman): Promise<CanonicalBody> {
    // A coarse, deterministic shape-param encoding of the canonical human,
    // so downstream (twin builder) has something stable to consume.
    const shapeParams: Record<string, number> = {
      height: human.heightCm,
      ...(human.weightKg !== null ? { weight: human.weightKg } : {}),
      shoulderWidth: human.bodyShape.shoulderWidthCm ?? 0,
      torsoRatio: human.bodyShape.torsoRatio ?? 0,
      legRatio: human.bodyShape.legRatio ?? 0,
    };
    return {
      provider: this.name,
      modelVersion: MOCK_BODY_MODEL_VERSION,
      meshFormat: 'glb',
      meshRef: null, // the real mesh is produced by the worker; skeleton has none
      shapeParams,
      refinedMeasurements: human.estimatedMeasurements, // passthrough (no refinement offline)
      rig: { skeleton: 'canonical-humanoid', boneCount: 0, blendshapeCount: 0 },
      metadata: { note: 'offline mock — deploy the twin-worker + Anny for a real body' },
    };
  }
}
