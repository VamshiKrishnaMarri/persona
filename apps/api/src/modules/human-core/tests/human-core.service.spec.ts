import type { CanonicalBody } from '@persona/types';
import { HumanCoreService } from '../human-core.service';
import { MockPerceptionProvider } from '../perception/mock.perception.provider';
import { MockBodyModelProvider } from '../body/mock.body-model.provider';
import type { BodyModelProvider } from '../body/body-model.provider';
import type { PerceptionInput } from '../perception/perception.provider';

const INPUT: PerceptionInput = {
  heightCm: 178,
  weightKg: 74,
  images: [
    { view: 'front', storageKey: 'c/front.jpg' },
    { view: 'side', storageKey: 'c/side.jpg' },
  ],
};

describe('MockPerceptionProvider', () => {
  it('assembles a CanonicalHuman from height with honest (low) confidence', async () => {
    const human = await new MockPerceptionProvider().perceive(INPUT);
    expect(human.heightCm).toBe(178);
    expect(human.weightKg).toBe(74);
    expect(human.estimatedMeasurements.chest?.valueCm).toBeGreaterThan(0);
    expect(human.estimatedMeasurements.chest?.confidence).toBeLessThan(0.6); // derived, not measured
    expect(human.bodyShape.legRatio).not.toBeNull();
    expect(human.bodyShape.bmi).toBeCloseTo(23.4, 0);
    expect(human.metadata.perceptionProvider).toBe('mock');
    expect(human.metadata.bodyModelProvider).toBeNull(); // not set until body stage
  });
});

describe('MockBodyModelProvider', () => {
  it('returns a provider-agnostic CanonicalBody from a CanonicalHuman', async () => {
    const human = await new MockPerceptionProvider().perceive(INPUT);
    const body = await new MockBodyModelProvider().estimateBody(human);
    expect(body.provider).toBe('mock');
    expect(body.meshFormat).toBe('glb');
    expect(body.shapeParams.height).toBe(178);
    expect(body.rig?.skeleton).toBe('canonical-humanoid');
  });
});

describe('HumanCoreService (engine)', () => {
  const svc = (): HumanCoreService =>
    new HumanCoreService(new MockPerceptionProvider(), new MockBodyModelProvider());

  it('reconstructs: perception → CanonicalHuman → body → refined CanonicalHuman', async () => {
    const { canonicalHuman, canonicalBody } = await svc().reconstruct(INPUT);
    expect(canonicalHuman.heightCm).toBe(178);
    expect(canonicalBody.provider).toBe('mock');
    // the body provider's provenance is folded into the source of truth
    expect(canonicalHuman.metadata.bodyModelProvider).toBe('mock');
    expect(canonicalHuman.schemaVersion).toBeGreaterThanOrEqual(1);
  });

  it('is provider-agnostic — swapping the body model changes provenance, not the contract', async () => {
    // A completely different body model, injected via the same interface.
    const fakeBody: BodyModelProvider = {
      name: 'future-model-x',
      estimateBody: async (): Promise<CanonicalBody> => ({
        provider: 'future-model-x',
        modelVersion: 'x@9',
        meshFormat: 'glb',
        meshRef: 'twins/x/mesh.glb',
        shapeParams: { z: 1 },
        refinedMeasurements: { waist: { valueCm: 80, confidence: 0.9 } }, // this model refines waist
        rig: { skeleton: 'x', boneCount: 200, blendshapeCount: 100 },
        metadata: {},
      }),
    };
    const service = new HumanCoreService(new MockPerceptionProvider(), fakeBody);
    const { canonicalHuman, canonicalBody } = await service.reconstruct(INPUT);

    // Same CanonicalHuman contract, different provider — no consumer would change.
    expect(canonicalBody.provider).toBe('future-model-x');
    expect(canonicalHuman.metadata.bodyModelProvider).toBe('future-model-x');
    // the swapped model's refinement flows into the source of truth
    expect(canonicalHuman.estimatedMeasurements.waist).toEqual({ valueCm: 80, confidence: 0.9 });
    // untouched sites remain from perception (merge, not replace)
    expect(canonicalHuman.estimatedMeasurements.chest?.valueCm).toBeGreaterThan(0);
    // the CanonicalHuman shape is identical regardless of which body model ran
    expect(Object.keys(canonicalHuman)).toEqual(
      expect.arrayContaining([
        'schemaVersion',
        'heightCm',
        'estimatedMeasurements',
        'bodyShape',
        'confidence',
        'metadata',
      ]),
    );
  });

  it('buildCanonicalHuman returns the source of truth without a body model', async () => {
    const human = await svc().buildCanonicalHuman(INPUT);
    expect(human.metadata.bodyModelProvider).toBeNull();
  });
});
