/** Garment attribute option lists — mirror the backend enums (schema.prisma). */
export const CATEGORIES = [
  'top',
  'bottom',
  'one_piece',
  'outerwear',
  'footwear',
  'accessory',
  'undergarment',
  'other',
] as const;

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

export const FORMALITIES = ['very_casual', 'casual', 'smart_casual', 'business', 'formal'] as const;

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

export const SEASONS = ['spring', 'summer', 'fall', 'winter', 'all_season'] as const;

export const OCCASIONS = [
  'casual',
  'work',
  'formal',
  'active',
  'lounge',
  'evening',
  'special',
] as const;

/** "smart_casual" → "Smart Casual". */
export const prettyLabel = (s: string): string =>
  s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
