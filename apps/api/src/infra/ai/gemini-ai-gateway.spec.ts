import type { StoragePort } from '../storage/storage.port';
import { GeminiAiGateway } from './gemini-ai-gateway';

/** A Gemini `generateContent` response body with a single text part. */
const geminiWith = (text: string, extra: Record<string, unknown> = {}): unknown => ({
  candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }],
  usageMetadata: { promptTokenCount: 11, candidatesTokenCount: 7 },
  ...extra,
});

const storage = {
  createDownloadUrl: async (key: string) => `https://images.example/${key}`,
} as unknown as StoragePort;

const request = {
  images: [{ storageKey: 'wardrobe/a.jpg', contentType: 'image/jpeg' }],
  prompt: 'Describe the garment.',
  schema: { type: 'object' as const },
};

/** Mock fetch: image URLs return bytes; the Gemini endpoint returns `body`. */
function mockFetch(body: unknown, ok = true): jest.Mock {
  return jest.fn(async (url: string) => {
    if (url.includes('generativelanguage.googleapis.com')) {
      return {
        ok,
        status: ok ? 200 : 500,
        json: async () => body,
        text: async () => JSON.stringify(body),
      } as Response;
    }
    return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) } as Response;
  });
}

describe('GeminiAiGateway.analyzeImage', () => {
  const make = (): GeminiAiGateway =>
    new GeminiAiGateway({ apiKey: 'k', model: 'gemini-2.0-flash', storage });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('parses structured JSON and reports provider, model, and usage', async () => {
    const fetchMock = mockFetch(geminiWith('{"category":"top","subcategory":"shirt"}'));
    global.fetch = fetchMock as unknown as typeof fetch;

    const res = await make().analyzeImage<{ category: string; subcategory: string }>(request);

    expect(res.data).toEqual({ category: 'top', subcategory: 'shirt' });
    expect(res.provider).toBe('gemini');
    expect(res.model).toBe('gemini-2.0-flash');
    expect(res.usage).toEqual({ inputTokens: 11, outputTokens: 7, imageUnits: 1 });

    // The Gemini call carries the image inline as base64 and asks for JSON.
    const geminiCall = fetchMock.mock.calls.find(([u]) => String(u).includes('generativelanguage'));
    const sent = JSON.parse((geminiCall?.[1] as { body: string }).body);
    expect(sent.generationConfig.responseMimeType).toBe('application/json');
    const parts = sent.contents[0].parts;
    expect(parts.some((p: { inline_data?: { mime_type: string } }) => p.inline_data)).toBe(true);
  });

  it('tolerates a ```json fenced response', async () => {
    global.fetch = mockFetch(geminiWith('```json\n{"category":"bottom"}\n```')) as never;
    const res = await make().analyzeImage<{ category: string }>(request);
    expect(res.data.category).toBe('bottom');
  });

  it('throws when the prompt is blocked', async () => {
    global.fetch = mockFetch({ promptFeedback: { blockReason: 'SAFETY' } }) as never;
    await expect(make().analyzeImage(request)).rejects.toThrow(/blocked/i);
  });

  it('throws a clear error on invalid JSON', async () => {
    global.fetch = mockFetch(geminiWith('sorry, I cannot do that')) as never;
    await expect(make().analyzeImage(request)).rejects.toThrow(/invalid JSON/i);
  });

  it('throws when there are no candidates', async () => {
    global.fetch = mockFetch({ usageMetadata: {} }) as never;
    await expect(make().analyzeImage(request)).rejects.toThrow(/no candidates/i);
  });

  it('throws when the Gemini request itself fails', async () => {
    global.fetch = mockFetch({ error: 'bad key' }, false) as never;
    await expect(make().analyzeImage(request)).rejects.toThrow(/Gemini request failed/i);
  });
});
