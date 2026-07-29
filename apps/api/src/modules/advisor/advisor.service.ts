import { Inject, Injectable, Logger } from '@nestjs/common';
import { AI_GATEWAY } from '@persona/shared';
import type { IAiGateway } from '@persona/shared';
import {
  ADVISOR_MODES,
  OUTFIT_CONFIDENCE_LEVELS,
  SHOPPING_PRIORITIES,
  type AdviceRequest,
  type AdviceResult,
  type AdvisorMode,
  type AdvisorOutfit,
  type OutfitConfidenceLevel,
  type OutfitItem,
  type OutfitRole,
  type ShoppingPriority,
  type ShoppingSuggestion,
  type WardrobeInsight,
} from '@persona/types';
import { WardrobeService } from '../wardrobe/wardrobe.service';
import type { WardrobeItemListEntry } from '../wardrobe/wardrobe.service';
import {
  ADVISOR_SCHEMA,
  ADVISOR_SYSTEM,
  buildAdvicePrompt,
  type AdvisorGarment,
  type RawAdvice,
  type RawAdvisorOutfit,
  type RawMissing,
} from './advisor.prompt';

const MAX_GARMENTS = 120;
const MAX_OUTFITS = 3;
const MAX_TOKENS = 6000;
const DEFAULT_CURRENCY = 'USD';

/**
 * AI Fashion Advisor (Phase 3+). The Stylist evolved into a true advisor: it
 * reads the user's intent and always helps, whatever the wardrobe holds. Three
 * strategies — dress from owned pieces, complete a look with a few purchases, or
 * inspire from scratch — sit behind one entry point, with the effective mode
 * auto-corrected so the user never hits a dead end (empty wardrobe → Inspire).
 *
 * The model does the styling; this service owns the invariants: owned garments
 * are validated against the real wardrobe (no hallucinated owned pieces), no
 * garment repeats in a look, roles follow the garment's category, and missing
 * pieces are normalised into a provider-agnostic {@link ShoppingSuggestion}.
 * Reads the wardrobe read-only — no CRUD is touched.
 */
@Injectable()
export class AdvisorService {
  private readonly logger = new Logger(AdvisorService.name);

  constructor(
    private readonly wardrobe: WardrobeService,
    @Inject(AI_GATEWAY) private readonly gateway: IAiGateway,
  ) {}

  async advise(userId: string, request: AdviceRequest): Promise<AdviceResult> {
    const page = await this.wardrobe.list(userId, { status: 'active', limit: 200, offset: 0 });
    const owned = page.items.slice(0, MAX_GARMENTS);

    // Never a dead end: an empty wardrobe can't source owned pieces, so inspire.
    const emptyWardrobe = owned.length === 0;
    const mode: AdvisorMode =
      emptyWardrobe && request.mode !== 'inspire' ? 'inspire' : request.mode;

    const byRef = new Map<string, WardrobeItemListEntry>();
    const garments: AdvisorGarment[] =
      mode === 'inspire'
        ? []
        : owned.map((item, i) => {
            const ref = `w${i + 1}`;
            byRef.set(ref, item);
            return toAdvisorGarment(ref, item);
          });

    let raw: RawAdvice;
    try {
      const res = await this.gateway.generateStructured<RawAdvice>({
        system: ADVISOR_SYSTEM,
        prompt: buildAdvicePrompt(mode, request, garments),
        schema: ADVISOR_SCHEMA,
        maxTokens: MAX_TOKENS,
      });
      raw = res.data;
      this.logger.log(
        `advisor[${mode}]: ${res.provider}/${res.model} → ${raw.outfits?.length ?? 0} look(s) ` +
          `over ${garments.length} garments in ${res.latencyMs}ms`,
      );
    } catch (err) {
      this.logger.error(`advisor generation failed: ${(err as Error).message}`);
      return {
        requestedMode: request.mode,
        mode,
        intent: '',
        outfits: [],
        insights: [],
        notice: "I couldn't put looks together just now. Please try again.",
      };
    }

    const outfits = (raw.outfits ?? [])
      .filter((o): o is NonNullable<typeof o> => o != null)
      .slice(0, MAX_OUTFITS)
      .map((o) => resolveOutfit(o, byRef, mode))
      .filter((o): o is AdvisorOutfit => o !== null);

    return {
      requestedMode: request.mode,
      mode,
      intent: typeof raw.intent === 'string' ? raw.intent.trim() : '',
      outfits,
      insights: normalizeInsights(raw.insights ?? []),
      notice: buildNotice(request.mode, mode, outfits.length),
    };
  }
}

/** Validate + resolve one raw look, or drop it (null). */
function resolveOutfit(
  raw: RawAdvisorOutfit,
  byRef: Map<string, WardrobeItemListEntry>,
  mode: AdvisorMode,
): AdvisorOutfit | null {
  const seen = new Set<string>();
  const owned: OutfitItem[] = [];
  for (const rawItem of raw.owned ?? []) {
    const ref = rawItem?.ref;
    if (ref == null) continue;
    const entry = byRef.get(ref);
    if (entry === undefined) continue; // hallucinated / outside the wardrobe → drop
    if (seen.has(entry.id)) continue; // no duplicate garments in one outfit
    seen.add(entry.id);
    owned.push(toOutfitItem(entry));
  }
  owned.sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);

  // Wardrobe mode never suggests purchases; other modes normalise them.
  const missing = mode === 'wardrobe' ? [] : normalizeMissing(raw.missing ?? []);

  if (owned.length === 0 && missing.length === 0) return null; // nothing real → not a look

  const explanation =
    typeof raw.explanation === 'string' && raw.explanation.trim() !== ''
      ? raw.explanation.trim()
      : 'A considered look for the occasion.';

  return {
    title:
      typeof raw.title === 'string' && raw.title.trim() !== '' ? raw.title.trim() : 'Your look',
    owned,
    missing,
    explanation,
    confidence: normalizeConfidence(raw.confidence),
    confidenceReason:
      typeof raw.confidenceReason === 'string' && raw.confidenceReason.trim() !== ''
        ? raw.confidenceReason.trim()
        : 'Based on the pieces available.',
    complete: missing.length === 0 && ownedIsWearable(owned),
  };
}

/** The role a garment plays is dictated by *what it is* — not the model's label. */
function roleFromCategory(category: string): OutfitRole {
  switch (category) {
    case 'top':
    case 'one_piece':
      return 'top';
    case 'bottom':
      return 'bottom';
    case 'footwear':
      return 'shoes';
    case 'outerwear':
      return 'outerwear';
    default:
      return 'accessory';
  }
}

const ROLE_ORDER: Record<OutfitRole, number> = {
  top: 0,
  bottom: 1,
  outerwear: 2,
  shoes: 3,
  accessory: 4,
};

/** Owned pieces alone make a wearable set: top+bottom+shoes, or a one_piece+shoes. */
function ownedIsWearable(owned: readonly OutfitItem[]): boolean {
  const hasOnePiece = owned.some((it) => it.category === 'one_piece');
  const has = (role: OutfitRole): boolean => owned.some((it) => it.role === role);
  const topOk = has('top') || hasOnePiece;
  const bottomOk = has('bottom') || hasOnePiece;
  return topOk && bottomOk && has('shoes');
}

function toAdvisorGarment(ref: string, item: WardrobeItemListEntry): AdvisorGarment {
  return {
    ref,
    name: item.name,
    category: item.category,
    subcategory: item.subcategory,
    colorFamily: item.primaryColorFamily,
    colors: item.colors.map((c) => c.name ?? c.family),
    pattern: item.pattern,
    material: item.materials[0]?.name ?? null,
    formality: item.formality,
    seasons: item.seasons,
    occasions: item.occasions,
    brand: item.brand,
  };
}

function garmentLabel(item: WardrobeItemListEntry): string {
  if (item.name !== null && item.name.trim() !== '') return item.name;
  if (item.subcategory !== null && item.subcategory.trim() !== '') return item.subcategory;
  return item.category.replace(/_/g, ' ');
}

function toOutfitItem(item: WardrobeItemListEntry): OutfitItem {
  return {
    role: roleFromCategory(item.category),
    garmentId: item.id,
    name: garmentLabel(item),
    category: item.category,
    subcategory: item.subcategory,
    colorFamily: item.primaryColorFamily ?? item.colors[0]?.family ?? null,
    imageUrl: item.imageUrl,
  };
}

function normalizeConfidence(raw: string | null | undefined): OutfitConfidenceLevel {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return (OUTFIT_CONFIDENCE_LEVELS as readonly string[]).includes(value)
    ? (value as OutfitConfidenceLevel)
    : 'medium';
}

function normalizePriority(raw: string | null | undefined): ShoppingPriority {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return (SHOPPING_PRIORITIES as readonly string[]).includes(value)
    ? (value as ShoppingPriority)
    : 'medium';
}

/** Turn raw model suggestions into validated, provider-agnostic ShoppingSuggestions. */
function normalizeMissing(raw: readonly (RawMissing | null)[]): ShoppingSuggestion[] {
  const out: ShoppingSuggestion[] = [];
  for (const m of raw) {
    if (m == null) continue;
    const itemType = typeof m.itemType === 'string' ? m.itemType.trim() : '';
    if (itemType === '') continue; // a suggestion with no item is meaningless
    const roleStr = typeof m.role === 'string' ? m.role.trim() : '';
    const role =
      (ROLE_ORDER as Record<string, number>)[roleStr] !== undefined
        ? (roleStr as OutfitRole)
        : 'accessory';
    out.push({
      role,
      itemType,
      color: typeof m.color === 'string' && m.color.trim() !== '' ? m.color.trim() : null,
      style: typeof m.style === 'string' && m.style.trim() !== '' ? m.style.trim() : null,
      reason:
        typeof m.reason === 'string' && m.reason.trim() !== ''
          ? m.reason.trim()
          : 'Completes the look.',
      priority: normalizePriority(m.priority),
      price: toPrice(m.priceMin, m.priceMax),
    });
  }
  return out.sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
}

function toPrice(
  min: number | null | undefined,
  max: number | null | undefined,
): ShoppingSuggestion['price'] {
  if (typeof min !== 'number' || typeof max !== 'number') return null;
  if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < 0) return null;
  return { min: Math.min(min, max), max: Math.max(min, max), currency: DEFAULT_CURRENCY };
}

function normalizeInsights(
  raw: readonly ({ observation?: string | null; suggestion?: string | null } | null)[],
): WardrobeInsight[] {
  const out: WardrobeInsight[] = [];
  for (const i of raw) {
    const observation = typeof i?.observation === 'string' ? i.observation.trim() : '';
    if (observation === '') continue;
    out.push({
      observation,
      suggestion:
        typeof i?.suggestion === 'string' && i.suggestion.trim() !== ''
          ? i.suggestion.trim()
          : null,
    });
  }
  return out;
}

function buildNotice(
  requested: AdvisorMode,
  effective: AdvisorMode,
  outfitCount: number,
): string | null {
  if (!(ADVISOR_MODES as readonly string[]).includes(requested)) return null;
  if (requested !== 'inspire' && effective === 'inspire') {
    return "Your wardrobe is empty, so I've styled these from scratch to inspire you — add pieces you like and I'll build around them.";
  }
  if (outfitCount === 0) {
    return "I couldn't shape a look this time. Try a different intent or add a few garments.";
  }
  return null;
}
