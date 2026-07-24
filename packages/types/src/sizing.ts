/**
 * Body-measurement + size-recommendation vocabulary.
 *
 * This is the contract every avatar/sizing stream coordinates through — AI
 * estimation, the backend models/APIs, the recommendation engine, and the
 * mobile experience all speak these shapes. Provider- and storage-agnostic:
 * just the data, no logic. All lengths are centimetres; weight is kilograms.
 */

/** Girth/length measurements a size chart can constrain (all centimetres). */
export const MEASUREMENT_KEYS = [
  'chest',
  'waist',
  'hip',
  'inseam',
  'shoulder',
  'sleeve',
  'neck',
  'thigh',
] as const;
export type MeasurementKey = (typeof MEASUREMENT_KEYS)[number];

/** Human-readable labels for forms and fit notes. */
export const MEASUREMENT_LABELS: Record<MeasurementKey, string> = {
  chest: 'chest',
  waist: 'waist',
  hip: 'hips',
  inseam: 'inseam',
  shoulder: 'shoulders',
  sleeve: 'sleeve',
  neck: 'neck',
  thigh: 'thigh',
};

/** How a measurement value was obtained. */
export const MEASUREMENT_SOURCES = ['manual', 'estimated'] as const;
export type MeasurementSource = (typeof MEASUREMENT_SOURCES)[number];

/** A single body measurement in centimetres, with provenance + confidence. */
export interface Measurement {
  key: MeasurementKey;
  /** Centimetres. */
  value: number;
  source: MeasurementSource;
  /** Model confidence 0..1 when `source === 'estimated'`; omitted for manual. */
  confidence?: number;
}

/**
 * A person's body profile: the basics used for estimation + display, plus the
 * sparse set of known measurements. `heightCm`/`weightKg` sit apart because
 * size charts don't constrain them — they drive estimation and sanity checks.
 */
export interface BodyProfile {
  heightCm?: number;
  weightKg?: number;
  measurements: Measurement[];
}

/** One measurement's acceptable range for a size, in centimetres. */
export interface SizeRange {
  key: MeasurementKey;
  minCm: number;
  maxCm: number;
}

/** One size in a brand's chart, e.g. "M" fits chest 96–101, waist 81–86. */
export interface SizeChartEntry {
  /** The brand's own label: "S", "M", "32", "US 8". */
  label: string;
  ranges: SizeRange[];
}

/** A brand's size chart for one garment type. Entries ordered small → large. */
export interface SizeChart {
  id: string;
  name: string;
  /** Garment type this chart applies to (aligns with WardrobeCategory). */
  garmentCategory: string;
  /** Optional owning brand. */
  brandId?: string;
  /** Brand display name (for the recommendation screen); falls back to `name`. */
  brandName?: string;
  /** Brand accent colour (hex), used for the brand mark and screen accents. */
  accentColor?: string;
  /** One-line fit philosophy, e.g. "Boxy, oversized streetwear". */
  fitPhilosophy?: string;
  /**
   * Which recommendation strategy to run (Agent 4 registry key). Lets a brand
   * plug in bespoke sizing logic without changing the engine. Defaults to
   * `'range'` — measurement ranges — when unset.
   */
  strategy?: string;
  /** Fit styles this brand offers for this chart. Defaults to all when unset. */
  fitStyles?: FitStyle[];
  entries: SizeChartEntry[];
}

/** How a recommended size fits on a given measurement. */
export const SIZE_FITS = ['tight', 'snug', 'ideal', 'relaxed', 'loose'] as const;
export type SizeFit = (typeof SIZE_FITS)[number];

/** The fit style a shopper wants — shifts which size the engine prefers. */
export const FIT_STYLES = ['slim', 'regular', 'relaxed'] as const;
export type FitStyle = (typeof FIT_STYLES)[number];

/** Per-measurement fit explanation for the recommended size. */
export interface FitNote {
  key: MeasurementKey;
  fit: SizeFit;
  /** Human message, e.g. "Snug across the chest". */
  message: string;
}

/**
 * The recommendation engine's output (Agent 4): a size, how confident we are,
 * and a human-readable explanation of why — works from measurements of any
 * provenance (manual today, AI-estimated as that matures).
 */
export interface SizeRecommendation {
  /** Best size label, or null when there's nothing to recommend from. */
  recommendedSize: string | null;
  /** Next-best label when the fit is borderline ("between sizes"). */
  alternateSize?: string;
  /** The fit style this recommendation was computed for. */
  fit: FitStyle;
  /** 0..1 — chart-measurement coverage × fit quality × estimation confidence. */
  confidence: number;
  /** Per-measurement fit for the recommended size. */
  fitNotes: FitNote[];
  /** Measurement keys actually used (present in both the profile and the chart). */
  usedKeys: MeasurementKey[];
  /** One-line human summary for the UI. */
  summary: string;
  /** Richer, natural-language reason referencing specific measurements. */
  explanation: string;
}
