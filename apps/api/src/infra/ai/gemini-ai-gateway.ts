import type {
  AiStructuredResponse,
  AiStructuredTextRequest,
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
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
}

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

/** Default output budget for a structured vision response (headroom for JSON). */
const VISION_MAX_TOKENS = 2048;

/** Default output budget for structured text reasoning (multi-outfit JSON is large). */
const STRUCTURED_MAX_TOKENS = 4096;

/**
 * Pull the model's text out of a Gemini response, failing loudly on the modes
 * that otherwise surface as empty/garbage attributes: a blocked prompt, a
 * missing/blocked candidate, or a response truncated by the token limit.
 */
function extractText(json: GeminiResponse): string {
  const block = json.promptFeedback?.blockReason;
  if (block !== undefined) {
    throw new Error(`Gemini blocked the request (${block}).`);
  }
  const candidate = json.candidates?.[0];
  if (candidate === undefined) {
    throw new Error('Gemini returned no candidates.');
  }
  const finish = candidate.finishReason;
  if (finish !== undefined && finish !== 'STOP' && finish !== 'MAX_TOKENS') {
    throw new Error(`Gemini stopped early (${finish}).`);
  }
  const text = (candidate.content?.parts ?? [])
    .map((p) => p.text ?? '')
    .join('')
    .trim();
  if (finish === 'MAX_TOKENS' && text === '') {
    throw new Error('Gemini response was truncated before any output.');
  }
  return text;
}

/** Parse JSON, tolerating stray ```json fences and failing with context. */
function parseJson<T>(text: string): T {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new Error(`Gemini returned invalid JSON: ${cleaned.slice(0, 200)}`);
  }
}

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
    const text = (json.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
    return { text, provider: 'gemini' };
  }

  async generateStructured<T>(
    request: AiStructuredTextRequest,
  ): Promise<AiStructuredResponse<T>> {
    const startedAt = Date.now();

    const instruction =
      `${request.prompt}\n\n` +
      `Respond ONLY with a JSON object matching this schema:\n` +
      `${JSON.stringify(request.schema)}\n\n` +
      `Return valid JSON with no commentary.`;

    const json = await this.call(
      [{ text: instruction }],
      request.system,
      request.maxTokens ?? STRUCTURED_MAX_TOKENS,
      true,
    );

    const data = parseJson<T>(extractText(json));
    return {
      data,
      provider: 'gemini',
      model: this.options.model,
      usage: {
        inputTokens: json.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: json.usageMetadata?.candidatesTokenCount ?? 0,
      },
      latencyMs: Date.now() - startedAt,
    };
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
      request.maxTokens ?? VISION_MAX_TOKENS,
      true,
    );

    const data = parseJson<T>(extractText(json));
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
