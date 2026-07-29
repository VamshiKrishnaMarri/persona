import { Inject, Injectable, Logger } from '@nestjs/common';
import type { CanonicalBody, CanonicalHuman } from '@persona/types';
import { BODY_MODEL_PROVIDER, type BodyModelProvider } from './body/body-model.provider';
import {
  PERCEPTION_PROVIDER,
  type PerceptionInput,
  type PerceptionProvider,
} from './perception/perception.provider';

/** The engine's result: the source-of-truth human + the provider-agnostic body. */
export interface HumanCoreResult {
  readonly canonicalHuman: CanonicalHuman;
  readonly canonicalBody: CanonicalBody;
}

/**
 * Human Core — the engine (NOT the product; the Digital Twin is its output).
 *
 * Flow (ADR-011): `Perception → CanonicalHuman → BodyModelProvider → CanonicalBody
 * → refined CanonicalHuman`. The `CanonicalHuman` is the single source of truth
 * every downstream module consumes; the concrete body model (Anny/MakeHuman/…)
 * is reached ONLY through {@link BodyModelProvider} and never leaks out. Swapping
 * either provider is a DI change with zero consumer impact.
 */
@Injectable()
export class HumanCoreService {
  private readonly logger = new Logger(HumanCoreService.name);

  constructor(
    @Inject(PERCEPTION_PROVIDER) private readonly perception: PerceptionProvider,
    @Inject(BODY_MODEL_PROVIDER) private readonly bodyModel: BodyModelProvider,
  ) {}

  /** Perception only — the source of truth before body-fit refinement. */
  buildCanonicalHuman(input: PerceptionInput): Promise<CanonicalHuman> {
    return this.perception.perceive(input);
  }

  /**
   * Full engine pass: build the CanonicalHuman, fit a body through the provider,
   * then fold the body's refined measurements + provenance back into the
   * CanonicalHuman so it remains the authoritative representation.
   */
  async reconstruct(input: PerceptionInput): Promise<HumanCoreResult> {
    const base = await this.perception.perceive(input);
    const body = await this.bodyModel.estimateBody(base);

    const canonicalHuman: CanonicalHuman = {
      ...base,
      estimatedMeasurements: { ...base.estimatedMeasurements, ...body.refinedMeasurements },
      metadata: { ...base.metadata, bodyModelProvider: body.provider },
    };

    this.logger.log(
      `human-core: perception=${base.metadata.perceptionProvider} body=${body.provider} ` +
        `confidence=${base.confidence.toFixed(2)}`,
    );
    return { canonicalHuman, canonicalBody: body };
  }
}
