import type { AiStructuredTextRequest, IAiGateway } from '@persona/shared';
import type { AdviceRequest } from '@persona/types';
import type { WardrobeCategory } from '../wardrobe/domain/wardrobe-item.entity';
import type { WardrobeItemListEntry, WardrobeService } from '../wardrobe/wardrobe.service';
import type { RawAdvice } from './advisor.prompt';
import { AdvisorService } from './advisor.service';

function item(
  id: string,
  category: WardrobeCategory,
  over: Partial<WardrobeItemListEntry> = {},
): WardrobeItemListEntry {
  return {
    id,
    userId: 'u1',
    name: `${category}-${id}`,
    category,
    subcategory: null,
    brand: null,
    size: null,
    pattern: null,
    formality: null,
    condition: null,
    primaryColorFamily: 'black',
    colors: [{ family: 'black' }],
    materials: [],
    seasons: [],
    occasions: [],
    isFavorite: false,
    status: 'active',
    provenance: 'owned',
    wearCount: 0,
    lastWornAt: null,
    aiMetadata: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    imageUrl: `https://img/${id}.jpg`,
    ...over,
  };
}

/** Build an AdvisorService over a fake wardrobe + a fake gateway that captures the prompt. */
function makeService(
  items: WardrobeItemListEntry[],
  raw: RawAdvice,
): { service: AdvisorService; seen: { prompt: string | null } } {
  const seen: { prompt: string | null } = { prompt: null };
  const wardrobe = {
    list: async () => ({ items, total: items.length, limit: 200, offset: 0 }),
  } as unknown as WardrobeService;
  const gateway = {
    generateStructured: async (req: AiStructuredTextRequest) => {
      seen.prompt = req.prompt;
      return {
        data: raw,
        provider: 'stub',
        model: 'fake',
        usage: { inputTokens: 0, outputTokens: 0 },
        latencyMs: 1,
      };
    },
  } as unknown as IAiGateway;
  return { service: new AdvisorService(wardrobe, gateway), seen };
}

function at<T>(arr: readonly T[], i: number): T {
  const v = arr[i];
  if (v === undefined) throw new Error(`expected an element at index ${i}`);
  return v;
}

describe('AdvisorService', () => {
  it('wardrobe mode: resolves owned pieces and never suggests purchases', async () => {
    const items = [item('a', 'top'), item('b', 'bottom'), item('c', 'footwear')];
    const raw: RawAdvice = {
      intent: 'Clean everyday casual.',
      outfits: [
        {
          title: 'Easy Monochrome',
          owned: [
            { role: 'top', ref: 'w1' },
            { role: 'bottom', ref: 'w2' },
            { role: 'shoes', ref: 'w3' },
          ],
          // model wrongly tries to suggest a purchase in wardrobe mode — must be dropped
          missing: [{ role: 'accessory', itemType: 'a belt', reason: 'x', priority: 'low' }],
          explanation: 'All-black, simple and sharp.',
          confidence: 'high',
          confidenceReason: 'Everything is present.',
        },
      ],
      insights: [{ observation: 'You have solid basics but no outerwear.', suggestion: null }],
    };
    const { service } = makeService(items, { ...raw });
    const result = await service.advise('u1', { mode: 'wardrobe' });

    expect(result.mode).toBe('wardrobe');
    const outfit = at(result.outfits, 0);
    expect(outfit.owned.map((o) => o.garmentId)).toEqual(['a', 'b', 'c']);
    expect(outfit.missing).toHaveLength(0); // wardrobe mode drops purchases
    expect(outfit.complete).toBe(true);
    expect(result.intent).toBe('Clean everyday casual.');
    expect(result.insights).toHaveLength(1);
  });

  it('never invents an owned garment: unknown refs are dropped', async () => {
    const items = [item('a', 'top'), item('b', 'bottom')];
    const raw: RawAdvice = {
      intent: 'x',
      outfits: [
        {
          title: 'Phantom',
          owned: [
            { role: 'top', ref: 'w1' },
            { role: 'shoes', ref: 'w99' }, // does not exist
          ],
          explanation: 'x',
          confidence: 'medium',
          confidenceReason: 'y',
        },
      ],
    };
    const { service } = makeService(items, raw);
    const result = await service.advise('u1', { mode: 'wardrobe' });
    const ids = at(result.outfits, 0).owned.map((o) => o.garmentId);
    expect(ids).toEqual(['a']);
    expect(ids).not.toContain('w99');
  });

  it('complete mode: keeps owned pieces and normalises missing suggestions', async () => {
    const items = [item('a', 'top'), item('b', 'bottom')];
    const raw: RawAdvice = {
      intent: 'Smart business casual.',
      outfits: [
        {
          title: 'Almost There',
          owned: [
            { role: 'top', ref: 'w1' },
            { role: 'bottom', ref: 'w2' },
          ],
          missing: [
            {
              role: 'shoes',
              itemType: 'brown leather loafers',
              color: 'brown',
              style: 'sleek almond-toe',
              reason: 'Completes the smart-casual base.',
              priority: 'high',
              priceMin: 120,
              priceMax: 80, // deliberately reversed → service should normalise
            },
          ],
          explanation: 'Owned shirt + chinos, add loafers.',
          confidence: 'medium',
          confidenceReason: 'One key piece missing.',
        },
      ],
    };
    const { service } = makeService(items, raw);
    const result = await service.advise('u1', { mode: 'complete' });
    const outfit = at(result.outfits, 0);
    expect(outfit.owned.map((o) => o.garmentId)).toEqual(['a', 'b']);
    expect(outfit.missing).toHaveLength(1);
    const buy = at(outfit.missing, 0);
    expect(buy.itemType).toBe('brown leather loafers');
    expect(buy.priority).toBe('high');
    expect(buy.price).toEqual({ min: 80, max: 120, currency: 'USD' }); // reversed range fixed
    expect(outfit.complete).toBe(false); // has a missing piece
  });

  it('empty wardrobe auto-switches to inspire and never dead-ends', async () => {
    const raw: RawAdvice = {
      intent: 'Luxury minimalism.',
      outfits: [
        {
          title: 'Quiet Luxury',
          owned: [],
          missing: [
            {
              role: 'top',
              itemType: 'ecru cashmere crewneck',
              reason: 'Foundation.',
              priority: 'high',
              priceMin: 120,
              priceMax: 260,
            },
            {
              role: 'bottom',
              itemType: 'charcoal wool trousers',
              reason: 'Drapes cleanly.',
              priority: 'high',
              priceMin: 90,
              priceMax: 180,
            },
            {
              role: 'shoes',
              itemType: 'minimal leather sneakers',
              reason: 'Understated.',
              priority: 'medium',
              priceMin: 100,
              priceMax: 220,
            },
          ],
          explanation: 'A restrained, tonal look from scratch.',
          confidence: 'high',
          confidenceReason: 'Built to the intent.',
        },
      ],
    };
    // user asked for wardrobe mode but owns nothing
    const { service } = makeService([], raw);
    const result = await service.advise('u1', { mode: 'wardrobe', style: 'luxury minimalism' });

    expect(result.requestedMode).toBe('wardrobe');
    expect(result.mode).toBe('inspire');
    expect(result.notice).toContain('empty');
    const outfit = at(result.outfits, 0);
    expect(outfit.owned).toHaveLength(0);
    expect(outfit.missing.length).toBeGreaterThanOrEqual(3);
  });

  it('inspire mode sends no wardrobe inventory to the model', async () => {
    const items = [item('a', 'top'), item('b', 'bottom')];
    const raw: RawAdvice = {
      intent: 'x',
      outfits: [
        {
          title: 't',
          owned: [],
          missing: [{ role: 'top', itemType: 'linen shirt', reason: 'r', priority: 'medium' }],
          explanation: 'e',
          confidence: 'medium',
          confidenceReason: 'c',
        },
      ],
    };
    const { service, seen } = makeService(items, raw);
    await service.advise('u1', { mode: 'inspire', style: 'beach vacation' });
    expect(seen.prompt).not.toBeNull();
    expect(seen.prompt).not.toContain('w1 —'); // no garment refs leaked into the prompt
    expect(seen.prompt).toContain('INSPIRE');
  });

  it('passes rejected looks into the prompt so they are not repeated', async () => {
    const items = [item('a', 'top'), item('b', 'bottom'), item('c', 'footwear')];
    const raw: RawAdvice = {
      intent: 'x',
      outfits: [
        {
          title: 't',
          owned: [{ role: 'top', ref: 'w1' }],
          explanation: 'e',
          confidence: 'low',
          confidenceReason: 'c',
        },
      ],
    };
    const { service, seen } = makeService(items, raw);
    const req: AdviceRequest = { mode: 'wardrobe', avoid: ['Easy Monochrome', 'Rugged Layers'] };
    await service.advise('u1', req);
    expect(seen.prompt).toContain('Easy Monochrome');
    expect(seen.prompt).toContain('Rugged Layers');
  });

  it('drops malformed suggestions (no itemType) and coerces bad priority', async () => {
    const items = [item('a', 'top')];
    const raw: RawAdvice = {
      intent: 'x',
      outfits: [
        {
          title: 't',
          owned: [{ role: 'top', ref: 'w1' }],
          missing: [
            { role: 'shoes', itemType: '', reason: 'r', priority: 'high' }, // no item → drop
            { role: 'bottom', itemType: 'grey trousers', reason: 'r', priority: 'urgent' }, // bad priority → medium
          ],
          explanation: 'e',
          confidence: 'medium',
          confidenceReason: 'c',
        },
      ],
    };
    const { service } = makeService(items, raw);
    const result = await service.advise('u1', { mode: 'complete' });
    const missing = at(result.outfits, 0).missing;
    expect(missing).toHaveLength(1);
    expect(at(missing, 0).itemType).toBe('grey trousers');
    expect(at(missing, 0).priority).toBe('medium');
  });
});
