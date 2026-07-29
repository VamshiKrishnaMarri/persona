import type { CanonicalHuman } from '@persona/types';

/** A captured source image reference (storage key, never bytes). */
export interface CaptureImageRef {
  readonly view: string; // front | left45 | right45 | side | back | face
  readonly storageKey: string;
}

/** Everything perception needs to assemble a CanonicalHuman. */
export interface PerceptionInput {
  readonly heightCm: number;
  readonly weightKg?: number;
  readonly images: readonly CaptureImageRef[];
}

/**
 * The perception boundary. Turns capture inputs into the provider-independent
 * {@link CanonicalHuman} (ADR-011). The real implementation runs the OSS
 * perception stack (BiRefNet/SAM2 seg · SCHP parse · RTMPose pose · Metric3D
 * depth) inside the twin-worker; the mock derives a plausible estimate offline.
 * Either way the OUTPUT contract is identical — consumers never know which ran.
 */
export interface PerceptionProvider {
  readonly name: string;
  perceive(input: PerceptionInput): Promise<CanonicalHuman>;
}

export const PERCEPTION_PROVIDER = Symbol('PERCEPTION_PROVIDER');
