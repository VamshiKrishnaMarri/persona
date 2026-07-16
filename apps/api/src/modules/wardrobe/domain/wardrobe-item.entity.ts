/**
 * Wardrobe domain (RFC 0002). Gender-inclusive by construction: a garment is
 * described by its attributes, never by gender. The `as const` vocabularies are
 * the single source of truth and mirror the Prisma enums; DTOs validate against
 * them and the string-literal types are derived from them.
 */

export const WARDROBE_CATEGORIES = [
  'top',
  'bottom',
  'one_piece',
  'outerwear',
  'footwear',
  'accessory',
  'undergarment',
  'other',
] as const;
export type WardrobeCategory = (typeof WARDROBE_CATEGORIES)[number];

export const PATTERNS = [
  'solid',
  'striped',
  'checked',
  'floral',
  'graphic',
  'dotted',
  'textured',
  'other',
] as const;
export type Pattern = (typeof PATTERNS)[number];

export const SEASONS = ['spring', 'summer', 'fall', 'winter', 'all_season'] as const;
export type Season = (typeof SEASONS)[number];

export const OCCASIONS = [
  'casual',
  'work',
  'formal',
  'active',
  'lounge',
  'evening',
  'special',
] as const;
export type Occasion = (typeof OCCASIONS)[number];

export const FORMALITIES = ['very_casual', 'casual', 'smart_casual', 'business', 'formal'] as const;
export type Formality = (typeof FORMALITIES)[number];

export const CONDITIONS = ['like_new', 'good', 'fair', 'worn'] as const;
export type Condition = (typeof CONDITIONS)[number];

export const COLOR_FAMILIES = [
  'black',
  'white',
  'gray',
  'beige',
  'brown',
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'multi',
  'other',
] as const;
export type ColorFamily = (typeof COLOR_FAMILIES)[number];

export const ITEM_STATUSES = ['active', 'archived'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const PROVENANCES = ['owned', 'wishlist', 'gifted'] as const;
export type Provenance = (typeof PROVENANCES)[number];

/** A single colour on a garment. */
export interface WardrobeColor {
  readonly family: ColorFamily;
  readonly name?: string;
  readonly hex?: string;
  readonly isPrimary?: boolean;
}

/** A material composition entry (percentages need not sum to 100). */
export interface WardrobeMaterial {
  readonly name: string;
  readonly percentage?: number;
}

/** A garment the person owns. Owned by the Wardrobe module. */
export interface WardrobeItem {
  readonly id: string;
  readonly userId: string;
  readonly name: string | null;
  readonly category: WardrobeCategory;
  readonly subcategory: string | null;
  readonly brand: string | null;
  readonly size: string | null;
  readonly pattern: Pattern | null;
  readonly formality: Formality | null;
  readonly condition: Condition | null;
  readonly primaryColorFamily: ColorFamily | null;
  readonly colors: WardrobeColor[];
  readonly materials: WardrobeMaterial[];
  readonly seasons: Season[];
  readonly occasions: Occasion[];
  readonly isFavorite: boolean;
  readonly status: ItemStatus;
  readonly provenance: Provenance;
  readonly wearCount: number;
  readonly lastWornAt: Date | null;
  /** Vision output (labels/confidence + embedding ref); null until Slice 4. */
  readonly aiMetadata: unknown;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/** Attributes accepted when creating an item (manual entry in Slice 3). */
export interface CreateWardrobeItemInput {
  readonly userId: string;
  readonly category: WardrobeCategory;
  readonly name?: string;
  readonly subcategory?: string;
  readonly brand?: string;
  readonly size?: string;
  readonly pattern?: Pattern;
  readonly formality?: Formality;
  readonly condition?: Condition;
  readonly primaryColorFamily?: ColorFamily;
  readonly colors?: WardrobeColor[];
  readonly materials?: WardrobeMaterial[];
  readonly seasons?: Season[];
  readonly occasions?: Occasion[];
  readonly isFavorite?: boolean;
  readonly provenance?: Provenance;
}

/**
 * Mutable attributes on update. `undefined` leaves a field untouched; an
 * explicit `null` clears a nullable field; arrays replace wholesale.
 */
export interface UpdateWardrobeItemInput {
  readonly name?: string | null;
  readonly category?: WardrobeCategory;
  readonly subcategory?: string | null;
  readonly brand?: string | null;
  readonly size?: string | null;
  readonly pattern?: Pattern | null;
  readonly formality?: Formality | null;
  readonly condition?: Condition | null;
  readonly primaryColorFamily?: ColorFamily | null;
  readonly colors?: WardrobeColor[];
  readonly materials?: WardrobeMaterial[];
  readonly seasons?: Season[];
  readonly occasions?: Occasion[];
  readonly isFavorite?: boolean;
  readonly status?: ItemStatus;
  readonly provenance?: Provenance;
}

/** Filters + pagination for listing a user's wardrobe. */
export interface ListWardrobeItemsFilter {
  readonly category?: WardrobeCategory;
  readonly status?: ItemStatus;
  readonly isFavorite?: boolean;
  readonly limit: number;
  readonly offset: number;
}

/** A page of items plus the total matching the filter (before pagination). */
export interface WardrobeItemPage {
  readonly items: WardrobeItem[];
  readonly total: number;
}
