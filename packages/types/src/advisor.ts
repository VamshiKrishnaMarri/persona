/**
 * AI Fashion Advisor vocabulary (Phase 3+).
 *
 * The advisor is a superset of the Stylist: it interprets a free-text style
 * intent (not keywords) and always helps — the wardrobe is *context*, never a
 * limitation. Three modes: dress from what's owned, complete a look with a few
 * key purchases, or inspire an outfit from scratch. Provider- and retailer-
 * agnostic: `ShoppingSuggestion` describes what to acquire, never where to buy.
 * Reuses the Stylist's shared vocab ([[stylist]]).
 */
import type {
  OutfitConfidenceLevel,
  OutfitItem,
  OutfitRole,
  StyleFit,
  StyleOccasion,
} from './stylist';

/**
 * How the advisor should source garments:
 * - `wardrobe` — only pieces the user already owns (never invents).
 * - `complete` — owned pieces where they fit, plus suggestions for what's missing.
 * - `inspire`  — a complete look from scratch; works even with an empty wardrobe.
 */
export const ADVISOR_MODES = ['wardrobe', 'complete', 'inspire'] as const;
export type AdvisorMode = (typeof ADVISOR_MODES)[number];

export const ADVISOR_MODE_LABELS: Record<AdvisorMode, string> = {
  wardrobe: 'Use my wardrobe',
  complete: 'Complete my look',
  inspire: 'Inspire me',
};

/** What the user asks the advisor for. Everything except `mode` is optional. */
export interface AdviceRequest {
  readonly mode: AdvisorMode;
  /** A named occasion, if the user picked one. */
  readonly occasion?: StyleOccasion;
  /** Free-text intent — "old money aesthetic", "powerful for an interview". */
  readonly style?: string;
  readonly colors?: readonly string[];
  readonly fit?: StyleFit;
  /** Free-text budget cue — "under $200", "mid-range", "splurge". */
  readonly budget?: string;
  readonly weather?: string;
  /** Session memory: titles of looks the user already rejected — don't repeat them. */
  readonly avoid?: readonly string[];
}

export const SHOPPING_PRIORITIES = ['high', 'medium', 'low'] as const;
export type ShoppingPriority = (typeof SHOPPING_PRIORITIES)[number];

/** An estimated price band. Currency is ISO 4217 (defaults to USD). */
export interface PriceRange {
  readonly min: number;
  readonly max: number;
  readonly currency: string;
}

/**
 * A provider-agnostic suggestion to acquire a garment the wardrobe lacks. This
 * is intelligence, not commerce — no retailer, SKU, or link. A future shopping
 * integration consumes this model; nothing here depends on one existing.
 */
export interface ShoppingSuggestion {
  readonly role: OutfitRole;
  /** What to look for — "brown leather loafers", "navy wool blazer". */
  readonly itemType: string;
  readonly color: string | null;
  /** Descriptive style cue — "sleek almond-toe", "relaxed double-breasted". */
  readonly style: string | null;
  /** Why this piece is worth acquiring for the look / wardrobe. */
  readonly reason: string;
  readonly priority: ShoppingPriority;
  readonly price: PriceRange | null;
}

/** A wardrobe-gap observation — the advisor's read of what's missing or thin. */
export interface WardrobeInsight {
  readonly observation: string;
  /** An actionable next step, when there is one — "one navy blazer unlocks…". */
  readonly suggestion: string | null;
}

/** One curated look: owned pieces, any pieces to acquire, and the reasoning. */
export interface AdvisorOutfit {
  readonly title: string;
  /** Real, owned garments resolved from the wardrobe (empty in Inspire Me). */
  readonly owned: readonly OutfitItem[];
  /** Pieces to acquire to realise the look (empty in pure wardrobe mode). */
  readonly missing: readonly ShoppingSuggestion[];
  /** Why this look — always present. Answers why this, why not alternatives. */
  readonly explanation: string;
  readonly confidence: OutfitConfidenceLevel;
  readonly confidenceReason: string;
  /** True when the owned pieces alone make a wearable set (nothing to buy). */
  readonly complete: boolean;
}

/** The advisor's answer: interpreted intent, looks, wardrobe insights, guidance. */
export interface AdviceResult {
  /** What the user asked for. */
  readonly requestedMode: AdvisorMode;
  /** What the advisor actually did — may differ (e.g. empty wardrobe → inspire). */
  readonly mode: AdvisorMode;
  /** The advisor's one-line reading of the requested style. */
  readonly intent: string;
  readonly outfits: readonly AdvisorOutfit[];
  readonly insights: readonly WardrobeInsight[];
  /** A friendly note when the advisor adapted (e.g. switched to Inspire) — else null. */
  readonly notice: string | null;
}
