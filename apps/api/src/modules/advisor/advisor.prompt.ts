import type { JsonSchema } from '@persona/shared';
import type { AdviceRequest, AdvisorMode } from '@persona/types';

/**
 * Versioned prompts + schema for the AI Fashion Advisor. All prompt logic lives
 * here, above the gateway and out of controllers. The advisor interprets the
 * user's *intent* (free-text style), then — depending on the mode — dresses them
 * from what they own, completes a look with a few key purchases, or inspires an
 * outfit from scratch. Owned garments are cited ONLY by the short refs we hand
 * it (validated server-side, so hallucinated owned pieces can't survive);
 * missing pieces are free-text shopping suggestions (explicitly not owned).
 */

export const ADVISOR_PROMPT_VERSION = 'advisor@1';

/** A wardrobe garment flattened for the prompt, keyed by a short stable ref. */
export interface AdvisorGarment {
  readonly ref: string;
  readonly name: string | null;
  readonly category: string;
  readonly subcategory: string | null;
  readonly colorFamily: string | null;
  readonly colors: readonly string[];
  readonly pattern: string | null;
  readonly material: string | null;
  readonly formality: string | null;
  readonly seasons: readonly string[];
  readonly occasions: readonly string[];
  readonly brand: string | null;
}

/** Raw model output — a piece the advisor recommends buying (not owned). */
export interface RawMissing {
  readonly role?: string | null;
  readonly itemType?: string | null;
  readonly color?: string | null;
  readonly style?: string | null;
  readonly reason?: string | null;
  readonly priority?: string | null;
  readonly priceMin?: number | null;
  readonly priceMax?: number | null;
}

/** Raw model output — one outfit before server-side validation. */
export interface RawAdvisorOutfit {
  readonly title?: string | null;
  readonly owned?: readonly ({ role?: string | null; ref?: string | null } | null)[] | null;
  readonly missing?: readonly (RawMissing | null)[] | null;
  readonly explanation?: string | null;
  readonly confidence?: string | null;
  readonly confidenceReason?: string | null;
}

/** Raw model output — a wardrobe-gap insight. */
export interface RawInsight {
  readonly observation?: string | null;
  readonly suggestion?: string | null;
}

/** Raw model output envelope — always validated/resolved before leaving the service. */
export interface RawAdvice {
  readonly intent?: string | null;
  readonly outfits?: readonly (RawAdvisorOutfit | null)[] | null;
  readonly insights?: readonly (RawInsight | null)[] | null;
}

export const ADVISOR_SYSTEM =
  'You are Persona, an elite personal fashion advisor. You dress a person for ' +
  'what they actually want — interpreting their intent, not matching keywords. ' +
  '"Old money", "Korean streetwear", "look powerful for an interview", "luxury ' +
  'minimalism" each imply a specific palette, silhouette, and formality; read ' +
  'that intent and commit to it.\n\n' +
  'Reason like a stylist: colour harmony, formality coherence, layering and ' +
  'proportion, occasion and weather suitability, and overall balance. Every ' +
  'outfit must explain itself — why this, why it beats the obvious alternative, ' +
  'and (when relevant) what wardrobe limitation shaped the choice. Never return a ' +
  'look without reasoning.\n\n' +
  'Two kinds of pieces exist:\n' +
  '- OWNED: garments already in the wardrobe, given with short ref ids (w1, w2, ' +
  '…). Reference these ONLY by ref id. Never invent an owned garment, never cite ' +
  'a ref that was not provided, never use the same ref twice in one outfit.\n' +
  '- MISSING: pieces to acquire. Describe them (type, colour, style) with a ' +
  'reason, a priority (high/medium/low), and an estimated price range. These are ' +
  'suggestions, never presented as owned.\n\n' +
  'Give honest confidence (high/medium/low) with a reason. When confidence is ' +
  'not high, say what is thin or missing. A one_piece (dress/jumpsuit) fills both ' +
  'top and bottom.';

/** JSON Schema the structured response must satisfy (re-validated in code). */
export const ADVISOR_SCHEMA: JsonSchema = {
  type: 'object',
  required: ['intent', 'outfits'],
  properties: {
    intent: { type: 'string' },
    outfits: {
      type: 'array',
      items: {
        type: 'object',
        required: ['title', 'explanation', 'confidence', 'confidenceReason'],
        properties: {
          title: { type: 'string' },
          owned: {
            type: 'array',
            items: {
              type: 'object',
              required: ['role', 'ref'],
              properties: { role: { type: 'string' }, ref: { type: 'string' } },
            },
          },
          missing: {
            type: 'array',
            items: {
              type: 'object',
              required: ['role', 'itemType', 'reason', 'priority'],
              properties: {
                role: { type: 'string' },
                itemType: { type: 'string' },
                color: { type: 'string' },
                style: { type: 'string' },
                reason: { type: 'string' },
                priority: { type: 'string' },
                priceMin: { type: 'number' },
                priceMax: { type: 'number' },
              },
            },
          },
          explanation: { type: 'string' },
          confidence: { type: 'string' },
          confidenceReason: { type: 'string' },
        },
      },
    },
    insights: {
      type: 'array',
      items: {
        type: 'object',
        required: ['observation'],
        properties: { observation: { type: 'string' }, suggestion: { type: 'string' } },
      },
    },
  },
};

/** Render one wardrobe garment as a compact, token-lean line. */
function formatGarment(g: AdvisorGarment): string {
  const parts: string[] = [`${g.category}${g.subcategory !== null ? ` / ${g.subcategory}` : ''}`];
  const color = g.colors.length > 0 ? g.colors.join('+') : g.colorFamily;
  if (color !== null) parts.push(`color: ${color}`);
  if (g.pattern !== null) parts.push(`pattern: ${g.pattern}`);
  if (g.formality !== null) parts.push(`formality: ${g.formality}`);
  if (g.material !== null) parts.push(`material: ${g.material}`);
  if (g.brand !== null) parts.push(`brand: ${g.brand}`);
  const label = g.name !== null ? ` "${g.name}"` : '';
  return `${g.ref} —${label} ${parts.join(' | ')}`;
}

/** The shared brief: what the person wants (intent, occasion, prefs, budget, weather). */
function requestContext(request: AdviceRequest): string {
  const lines: string[] = [];
  if (request.style !== undefined && request.style.trim() !== '') {
    lines.push(`Style intent (interpret this): "${request.style.trim()}"`);
  }
  if (request.occasion !== undefined) lines.push(`Occasion: ${request.occasion}`);
  if (request.weather !== undefined && request.weather.trim() !== '') {
    lines.push(`Weather: ${request.weather.trim()}`);
  }
  if (request.fit !== undefined) lines.push(`Preferred fit: ${request.fit}`);
  if (request.colors !== undefined && request.colors.length > 0) {
    lines.push(`Favourite colours: ${request.colors.join(', ')}`);
  }
  if (request.budget !== undefined && request.budget.trim() !== '') {
    lines.push(`Budget: ${request.budget.trim()} (respect this in price ranges)`);
  }
  if (request.avoid !== undefined && request.avoid.length > 0) {
    lines.push(
      `Already rejected — do NOT repeat these looks or close variants: ${request.avoid.join('; ')}`,
    );
  }
  if (lines.length === 0) lines.push('No specifics given — style versatile, everyday looks.');
  return lines.join('\n');
}

function inventoryBlock(garments: readonly AdvisorGarment[]): string {
  return `The person's wardrobe (${garments.length} garments):\n${garments
    .map(formatGarment)
    .join('\n')}`;
}

const CLOSING =
  'Return exactly THREE distinct looks, best first — vary silhouette, palette, or ' +
  'layering so they are meaningfully different. Also return 2–3 `insights`: honest ' +
  "observations about the wardrobe's gaps or opportunities (e.g. \"many casual tops " +
  'but no formal shoes", "a navy blazer would unlock several office looks"). Ground ' +
  'every explanation in the specific pieces by name.';

/**
 * Build the mode-specific brief. Owned pieces are cited by ref; missing pieces
 * are described. The three modes differ only in how garments may be sourced.
 */
export function buildAdvicePrompt(
  mode: AdvisorMode,
  request: AdviceRequest,
  garments: readonly AdvisorGarment[],
): string {
  const context = requestContext(request);

  if (mode === 'inspire') {
    return (
      `${context}\n\n` +
      `Mode: INSPIRE ME. Design complete outfits from scratch — ignore any existing ` +
      `wardrobe. Every piece is a MISSING suggestion (leave "owned" empty). Each look ` +
      `must cover top, bottom (or a one_piece), shoes, and add outerwear/accessories ` +
      `where the look calls for it. This is aspirational styling that realises the ` +
      `intent.\n\n${CLOSING}`
    );
  }

  const inventory = inventoryBlock(garments);

  if (mode === 'wardrobe') {
    return (
      `${context}\n\n${inventory}\n\n` +
      `Mode: USE MY WARDROBE. Build looks using ONLY owned garments, cited by ref in ` +
      `"owned". Do NOT suggest anything to buy — leave "missing" empty. If a look ` +
      `cannot be fully completed from the wardrobe, still assemble the best owned ` +
      `combination and be honest in the explanation about what it lacks.\n\n${CLOSING}`
    );
  }

  return (
    `${context}\n\n${inventory}\n\n` +
    `Mode: COMPLETE MY LOOK. Use owned garments (cited by ref in "owned") wherever ` +
    `they serve the intent, and for anything genuinely missing add a "missing" ` +
    `suggestion with a reason it improves the look, a priority, and a price range. ` +
    `Prefer looks that are mostly owned with only a few high-value additions. If a ` +
    `look is already complete from the wardrobe, leave its "missing" empty.\n\n${CLOSING}`
  );
}
