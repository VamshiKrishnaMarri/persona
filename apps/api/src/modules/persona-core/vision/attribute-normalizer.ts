import { Injectable } from '@nestjs/common';
import {
  COLOR_FAMILIES,
  FORMALITIES,
  OCCASIONS,
  PATTERNS,
  SEASONS,
  WARDROBE_CATEGORIES,
} from '../../wardrobe/domain/wardrobe-item.entity';
import type { NormalizedAttributes, NormalizedField, RawGarmentAttributes } from './contracts';

/** Version stamped into provenance; bump on any behavioural change. */
export const NORMALIZATION_VERSION = 'norm@1';

const DEFAULT_CONFIDENCE = 0.5;
const HEX = /^#[0-9a-f]{6}$/;

const CATEGORY_SYNONYMS: Record<string, string> = {
  shirt: 'top',
  t_shirt: 'top',
  tshirt: 'top',
  tee: 'top',
  blouse: 'top',
  sweater: 'top',
  knit: 'top',
  hoodie: 'top',
  pants: 'bottom',
  trousers: 'bottom',
  jeans: 'bottom',
  chinos: 'bottom',
  shorts: 'bottom',
  skirt: 'bottom',
  dress: 'one_piece',
  jumpsuit: 'one_piece',
  jacket: 'outerwear',
  coat: 'outerwear',
  blazer: 'outerwear',
  shoes: 'footwear',
  sneakers: 'footwear',
  boots: 'footwear',
  hat: 'accessory',
  belt: 'accessory',
  scarf: 'accessory',
  bag: 'accessory',
};

const COLOR_SYNONYMS: Record<string, string> = {
  navy: 'blue',
  royal: 'blue',
  teal: 'blue',
  denim: 'blue',
  maroon: 'red',
  burgundy: 'red',
  crimson: 'red',
  olive: 'green',
  mint: 'green',
  forest: 'green',
  charcoal: 'gray',
  grey: 'gray',
  slate: 'gray',
  cream: 'beige',
  ivory: 'beige',
  tan: 'beige',
  khaki: 'beige',
  gold: 'yellow',
  mustard: 'yellow',
  coral: 'orange',
  peach: 'orange',
  lavender: 'purple',
  violet: 'purple',
  magenta: 'purple',
  chocolate: 'brown',
};

const SEASON_SYNONYMS: Record<string, string> = { autumn: 'fall' };

/**
 * Stage 4 — the Persona normalization + validation layer (ADR 0011,
 * refinement 3). An anti-corruption boundary between provider vocabulary and the
 * canonical RFC 0002 domain: it lowercases/underscores tokens, maps synonyms,
 * validates against the enums, clamps confidences and array sizes, and drops
 * anything unrecognised (with a warning). Raw provider output never reaches the
 * domain — only what this layer emits does. Pure and deterministic.
 */
@Injectable()
export class AttributeNormalizer {
  normalize(raw: RawGarmentAttributes): NormalizedAttributes {
    const attributes: Record<string, NormalizedField<unknown>> = {};
    const warnings: string[] = [];
    const conf = (key: string): number => clamp01(raw.confidence?.[key] ?? DEFAULT_CONFIDENCE);
    const add = (key: string, value: unknown): void => {
      attributes[key] = { value, confidence: conf(key) };
    };

    const category = member(mapToken(raw.category, CATEGORY_SYNONYMS), WARDROBE_CATEGORIES);
    if (raw.category != null) {
      if (category !== null) add('category', category);
      else {
        add('category', 'other');
        warnings.push(`unrecognised category "${raw.category}" → other`);
      }
    }

    const primary = member(mapToken(raw.primaryColor, COLOR_SYNONYMS), COLOR_FAMILIES);
    if (primary !== null) add('primaryColorFamily', primary);
    else if (raw.primaryColor != null) warnings.push(`dropped primaryColor "${raw.primaryColor}"`);

    if (typeof raw.subcategory === 'string' && raw.subcategory.trim() !== '') {
      add('subcategory', raw.subcategory.trim().slice(0, 80));
    }

    const pattern = member(token(raw.pattern), PATTERNS);
    if (pattern !== null) add('pattern', pattern);
    else if (raw.pattern != null) warnings.push(`dropped pattern "${raw.pattern}"`);

    const formality = member(token(raw.formality), FORMALITIES);
    if (formality !== null) add('formality', formality);
    else if (raw.formality != null) warnings.push(`dropped formality "${raw.formality}"`);

    const colors = (raw.colors ?? [])
      .map((c) => normalizeColor(c))
      .filter((c): c is { family: string; name?: string; hex?: string } => c !== null)
      .slice(0, 12);
    if (colors.length > 0) add('colors', colors);

    const materials = (raw.materials ?? [])
      .filter((m): m is { name: string; percentage?: number | null } => {
        return m != null && typeof m.name === 'string' && m.name.trim() !== '';
      })
      .map((m) => ({
        name: m.name.trim().toLowerCase().slice(0, 50),
        ...(typeof m.percentage === 'number'
          ? { percentage: Math.min(100, Math.max(0, Math.round(m.percentage))) }
          : {}),
      }))
      .slice(0, 12);
    if (materials.length > 0) add('materials', materials);

    const seasons = uniqueMembers(raw.seasons, SEASON_SYNONYMS, SEASONS);
    if (seasons.length > 0) add('seasons', seasons);

    const occasions = uniqueMembers(raw.occasions, {}, OCCASIONS);
    if (occasions.length > 0) add('occasions', occasions);

    return { attributes, warnings };
  }
}

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

/** Lowercase + collapse spaces/hyphens to underscores. */
function token(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

/** Tokenize, then apply a synonym map. */
function mapToken(
  value: string | null | undefined,
  synonyms: Record<string, string>,
): string | null {
  const t = token(value);
  if (t === null) return null;
  return synonyms[t] ?? t;
}

function member<T extends readonly string[]>(value: string | null, list: T): T[number] | null {
  return value !== null && (list as readonly string[]).includes(value)
    ? (value as T[number])
    : null;
}

function uniqueMembers<T extends readonly string[]>(
  values: readonly (string | null)[] | null | undefined,
  synonyms: Record<string, string>,
  list: T,
): T[number][] {
  const out = new Set<T[number]>();
  for (const v of values ?? []) {
    const m = member(mapToken(v, synonyms), list);
    if (m !== null) out.add(m);
  }
  return [...out];
}

function normalizeColor(
  c: { name?: string | null; family?: string | null; hex?: string | null } | null,
): { family: string; name?: string; hex?: string } | null {
  if (c == null) return null;
  const family = member(mapToken(c.family, COLOR_SYNONYMS), COLOR_FAMILIES);
  if (family === null) return null;
  const hex =
    typeof c.hex === 'string' && HEX.test(c.hex.toLowerCase()) ? c.hex.toLowerCase() : undefined;
  const name =
    typeof c.name === 'string' && c.name.trim() !== '' ? c.name.trim().slice(0, 50) : undefined;
  return { family, ...(name !== undefined ? { name } : {}), ...(hex !== undefined ? { hex } : {}) };
}
