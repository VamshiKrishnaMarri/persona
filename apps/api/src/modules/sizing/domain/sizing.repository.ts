import type { BodyProfile, Measurement, SizeChart } from '@persona/types';

/** A stored body profile — the shared shape plus who it belongs to. */
export interface StoredBodyProfile extends BodyProfile {
  userId: string;
}

/** Writable fields of a body profile. */
export interface SaveBodyProfileInput {
  heightCm?: number;
  weightKg?: number;
  measurements: Measurement[];
}

/** A size the shopper saved for a brand chart (kept in the profile). */
export interface SavedSize {
  size: string;
  fit: string;
  confidence: number;
  chartName: string;
  savedAt: string;
}

/**
 * Persistence boundary for the Sizing module (ADR 0006): the caller's body
 * profile and the brand size charts recommendations run against. One cohesive
 * port keeps the module's data access swappable and e2e-testable in memory.
 */
export interface SizingRepository {
  getProfile(userId: string): Promise<StoredBodyProfile | null>;
  upsertProfile(userId: string, input: SaveBodyProfileInput): Promise<StoredBodyProfile>;
  listCharts(filter?: { garmentCategory?: string }): Promise<SizeChart[]>;
  getChart(id: string): Promise<SizeChart | null>;
  /** Persist a recommended size for a chart onto the caller's profile. */
  saveRecommendedSize(userId: string, chartId: string, saved: SavedSize): Promise<void>;
  /** Sizes the caller has saved, keyed by chart id. */
  getSavedSizes(userId: string): Promise<Record<string, SavedSize>>;
}

/** DI token for {@link SizingRepository}. */
export const SIZING_REPOSITORY = Symbol('SIZING_REPOSITORY');
