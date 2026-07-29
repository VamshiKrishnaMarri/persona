import type { CanonicalBody, CanonicalHuman } from '@persona/types';

/**
 * The provider-agnostic body-model boundary (ADR-002 + ADR-011) — the same
 * pattern as `AI_GATEWAY` and `GARMENT_DETECTION_PROVIDER`. A body model
 * (Anny today; MakeHuman or a licensed SMPL-X tomorrow) takes the
 * {@link CanonicalHuman} and returns a normalised {@link CanonicalBody}. NOTHING
 * downstream references a concrete provider — swapping is a DI binding change.
 */
export interface BodyModelProvider {
  /** Stable id for provenance ("mock", "anny", "makehuman", …). */
  readonly name: string;
  /** Fit a body to the canonical human; returns a provider-agnostic body. */
  estimateBody(human: CanonicalHuman): Promise<CanonicalBody>;
}

/** DI token for the active {@link BodyModelProvider} (config-selected). */
export const BODY_MODEL_PROVIDER = Symbol('BODY_MODEL_PROVIDER');

/** Expected failure from a body model (down/unconfigured/worker-unavailable). */
export class BodyModelUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BodyModelUnavailableError';
  }
}
