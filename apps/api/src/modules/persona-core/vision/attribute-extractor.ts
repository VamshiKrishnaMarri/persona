import { Inject, Injectable } from '@nestjs/common';
import { AI_GATEWAY } from '@persona/shared';
import type { AiImageRef, AiStructuredResponse, IAiGateway } from '@persona/shared';
import type { RawGarmentAttributes } from './contracts';
import { EXTRACTION_PROMPT, EXTRACTION_SCHEMA } from './prompts';

/**
 * Stage 3 — attribute extraction (ADR 0011). Returns the provider's RAW
 * structured attributes; callers MUST pass this through the normalization +
 * validation layer before anything is persisted. Separate contract from
 * detection so the two can use different providers after benchmarking.
 */
@Injectable()
export class AttributeExtractor {
  constructor(@Inject(AI_GATEWAY) private readonly gateway: IAiGateway) {}

  extract(image: AiImageRef): Promise<AiStructuredResponse<RawGarmentAttributes>> {
    return this.gateway.analyzeImage<RawGarmentAttributes>({
      images: [image],
      prompt: EXTRACTION_PROMPT,
      schema: EXTRACTION_SCHEMA,
    });
  }
}
