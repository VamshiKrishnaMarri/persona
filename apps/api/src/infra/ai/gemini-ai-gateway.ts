import type {
  AiStructuredResponse,
  AiTextRequest,
  AiTextResponse,
  AiVisionRequest,
  IAiGateway,
} from '@persona/shared';
import type { AiCapability } from '@persona/types';
import type { StoragePort } from '../storage/storage.port';

export interface GeminiAiGatewayOptions {
  readonly apiKey: string;
  readonly model: string;
  /** Resolves stored images to bytes (adapter fetches server-side, ADR 0011). */
  readonly storage: StoragePort;
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
}

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * Real vision adapter over Google Gemini, behind {@link IAiGateway} so providers
 * stay swappable (docs/0007-ai.md). It fetches the image from storage, asks
 * Gemini for JSON matching the caller's schema, and is instructed to return
 * `null` for any field it cannot determine confidently rather than guess — the
 * Review screen remains the human verification step (ADR 0011). Normalization +
 * validation happen above the gateway, as with any provider.
 */
export class GeminiAiGateway implements IAiGateway {
  readonly capabilities: readonly AiCapability[] = ['text', 'vision', 'structured'];

  constructor(private readonly options: GeminiAiGatewayOptions) {}

  async generateText(request: AiTextRequest): Promise<AiTextResponse> {
    const json = await this.call([{ text: request.prompt }], request.system, request.maxTokens);
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    return { text, provider: 'gemini' };
  }

  async analyzeImage<T>(request: AiVisionRequest): Promise<AiStructuredResponse<T>> {
    const startedAt = Date.now();

    const imageParts = await Promise.all(
      request.images.map(async (image) => {
        const url = await this.options.storage.createDownloadUrl(image.storageKey);
        const res = await fetch(url);
        if (!res.ok) {
          throw new Error(`Failed to fetch image for analysis (${res.status})`);
        }
        const bytes = Buffer.from(await res.arrayBuffer());
        return { inline_data: { mime_type: image.contentType, data: bytes.toString('base64') } };
      }),
    );

    const instruction =
      `${request.prompt}\n\n` +
      `Respond ONLY with a JSON object matching this schema:\n` +
      `${JSON.stringify(request.schema)}\n\n` +
      `Use null for any field you cannot determine confidently from the image — ` +
      `do not guess. Return valid JSON with no commentary.`;

    const json = await this.call(
      [{ text: instruction }, ...imageParts],
      request.system,
      request.maxTokens ?? 1024,
      true,
    );

    const raw = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    const data = JSON.parse(raw) as T;
    return {
      data,
      provider: 'gemini',
      model: this.options.model,
      usage: {
        inputTokens: json.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: json.usageMetadata?.candidatesTokenCount ?? 0,
        imageUnits: request.images.length,
      },
      latencyMs: Date.now() - startedAt,
    };
  }

  private async call(
    parts: unknown[],
    system: string | undefined,
    maxOutputTokens: number | undefined,
    jsonOnly = false,
  ): Promise<GeminiResponse> {
    const body: Record<string, unknown> = {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0,
        ...(maxOutputTokens !== undefined ? { maxOutputTokens } : {}),
        ...(jsonOnly ? { responseMimeType: 'application/json' } : {}),
      },
      ...(system !== undefined ? { systemInstruction: { parts: [{ text: system }] } } : {}),
    };
    const res = await fetch(
      `${ENDPOINT}/${this.options.model}:generateContent?key=${this.options.apiKey}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      },
    );
    if (!res.ok) {
      throw new Error(`Gemini request failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
    }
    return (await res.json()) as GeminiResponse;
  }
}
