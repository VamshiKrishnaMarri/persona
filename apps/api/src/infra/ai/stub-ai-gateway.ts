import { Injectable } from '@nestjs/common';
import type {
  AiStructuredResponse,
  AiStructuredTextRequest,
  AiTextRequest,
  AiTextResponse,
  AiVisionRequest,
  IAiGateway,
} from '@persona/shared';
import type { AiCapability } from '@persona/types';

/**
 * Deterministic placeholder implementation of {@link IAiGateway}.
 *
 * The production vision provider is intentionally NOT locked yet — it is chosen
 * by benchmark (ADR 0011). This stub lets the full analysis pipeline be built,
 * wired, and tested end-to-end behind the gateway port without a paid API or a
 * premature provider commitment. It reports `provider: 'stub'` so provenance is
 * honest. Real adapters (gemini/claude/openai) replace it by configuration.
 *
 * The stub deliberately emits provider-flavoured values (mixed casing, spaces)
 * so the Persona normalization + validation layer is exercised.
 */
@Injectable()
export class StubAiGateway implements IAiGateway {
  readonly capabilities: readonly AiCapability[] = ['text', 'vision', 'structured'];

  async generateText(_request: AiTextRequest): Promise<AiTextResponse> {
    return { text: '[stub]', provider: 'stub' };
  }

  /**
   * The stub has no wardrobe context (that lives in the caller's prompt), so it
   * can't assemble real outfits. It returns an empty result — the AI Stylist is
   * a real-provider feature (gemini). This keeps the port total and lets the
   * pipeline be wired/tested without a paid API; services inject a fake gateway
   * with canned outfits for unit tests.
   */
  async generateStructured<T>(
    _request: AiStructuredTextRequest,
  ): Promise<AiStructuredResponse<T>> {
    return {
      data: { outfits: [] } as unknown as T,
      provider: 'stub',
      model: 'stub-reasoner-v0',
      usage: { inputTokens: 256, outputTokens: 8 },
      latencyMs: 5,
    };
  }

  async analyzeImage<T>(request: AiVisionRequest): Promise<AiStructuredResponse<T>> {
    const isDetection = JSON.stringify(request.schema).includes('garmentPresent');
    const data = (isDetection ? STUB_DETECTION : STUB_EXTRACTION) as unknown as T;
    return {
      data,
      provider: 'stub',
      model: 'stub-vision-v0',
      usage: { inputTokens: 512, outputTokens: 128, imageUnits: request.images.length },
      latencyMs: 5,
    };
  }
}

const STUB_DETECTION = {
  garmentPresent: true,
  confidence: 0.95,
  region: { x: 0.05, y: 0.05, width: 0.9, height: 0.9 },
  multiple: false,
  notes: ['stub-detector'],
};

const STUB_EXTRACTION = {
  category: 'top',
  subcategory: 'oxford shirt',
  primaryColor: 'Blue',
  colors: [{ name: 'navy', family: 'Blue', hex: '#1F3A5F' }],
  materials: [{ name: 'Cotton', percentage: 100 }],
  pattern: 'solid',
  formality: 'smart casual',
  seasons: ['all season'],
  occasions: ['work', 'casual'],
  confidence: {
    category: 0.96,
    subcategory: 0.9,
    primaryColorFamily: 0.9,
    colors: 0.8,
    pattern: 0.88,
    formality: 0.6,
    seasons: 0.5,
    occasions: 0.55,
    materials: 0.4,
  },
};
