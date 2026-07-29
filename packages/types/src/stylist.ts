/**
 * AI Stylist vocabulary (Phase 3).
 *
 * Provider- and storage-agnostic shapes shared by the API (which fills them
 * from Gemini's reasoning) and the mobile app (which renders them). The stylist
 * reasons ONLY over the user's own wardrobe: every garment referenced in an
 * outfit is an item the user actually owns — the API validates this, so the
 * client can trust that a `garmentId` always resolves. Just the data, no logic.
 */

/** The occasions a person can ask the stylist to dress them for. */
export const STYLE_OCCASIONS = ['office', 'casual', 'date', 'party', 'travel', 'gym'] as const;
export type StyleOccasion = (typeof STYLE_OCCASIONS)[number];

/** Human-readable labels for the occasion picker. */
export const STYLE_OCCASION_LABELS: Record<StyleOccasion, string> = {
  office: 'Office',
  casual: 'Casual',
  date: 'Date',
  party: 'Party',
  travel: 'Travel',
  gym: 'Gym',
};

/** Optional fit preference the stylist should lean into. */
export const STYLE_FITS = ['slim', 'regular', 'relaxed'] as const;
export type StyleFit = (typeof STYLE_FITS)[number];

/** The role a garment plays in a complete outfit. */
export const OUTFIT_ROLES = ['top', 'bottom', 'shoes', 'outerwear', 'accessory'] as const;
export type OutfitRole = (typeof OUTFIT_ROLES)[number];

/** Confidence band the stylist assigns to an outfit (honest, not numeric noise). */
export const OUTFIT_CONFIDENCE_LEVELS = ['high', 'medium', 'low'] as const;
export type OutfitConfidenceLevel = (typeof OUTFIT_CONFIDENCE_LEVELS)[number];

/** What the person asks the stylist for. */
export interface StyleRequest {
  readonly occasion: StyleOccasion;
  /** Free-text weather context, e.g. "cold and rainy". */
  readonly weather?: string;
  readonly fit?: StyleFit;
  /** Colours the person likes, e.g. ["navy", "olive"]. */
  readonly favoriteColors?: readonly string[];
}

/**
 * One garment slotted into an outfit, resolved from the wardrobe by the API.
 * Carries just enough to render a card — the full item is a wardrobe fetch away.
 */
export interface OutfitItem {
  readonly role: OutfitRole;
  /** The real wardrobe item id — always an item the user owns. */
  readonly garmentId: string;
  readonly name: string;
  readonly category: string;
  readonly subcategory: string | null;
  readonly colorFamily: string | null;
  readonly imageUrl: string | null;
}

/** A role the wardrobe can't fill for this outfit, with why it matters. */
export interface OutfitGap {
  readonly role: OutfitRole;
  readonly reason: string;
}

/** One curated outfit the stylist assembled (complete, or honest about gaps). */
export interface Outfit {
  /** A short evocative name, e.g. "Sharp & Minimal". */
  readonly title: string;
  readonly items: readonly OutfitItem[];
  /** Why this outfit works — always present, never empty. */
  readonly explanation: string;
  readonly confidence: OutfitConfidenceLevel;
  /** Why the confidence is what it is (what's strong, or what's missing). */
  readonly confidenceReason: string;
  /** Roles the wardrobe couldn't fill; empty when the outfit is complete. */
  readonly gaps: readonly OutfitGap[];
  /** True only when a genuinely wearable set (top/bottom/shoes) is present. */
  readonly complete: boolean;
}

/** The stylist's answer to a style request: up to three curated outfits. */
export interface StyleRecommendation {
  readonly occasion: StyleOccasion;
  readonly outfits: readonly Outfit[];
  /** Set only when the wardrobe is too sparse to style at all — else null. */
  readonly notice: string | null;
}
