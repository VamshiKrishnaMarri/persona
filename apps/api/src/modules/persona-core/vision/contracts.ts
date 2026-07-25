/**
 * Vision-pipeline contracts (ADR 0011). These are Persona-owned shapes. Raw
 * provider output is mapped into these and never persisted directly.
 */
import type { AiUsage } from '@persona/shared';

/** Lifecycle of an item's AI analysis. */
export type AnalysisStatus = 'pending' | 'suggested' | 'verified' | 'failed' | 'rejected_quality';

/** Stage 1 output — technical usability of the image, before any AI call. */
export interface QualityReport {
  readonly acceptable: boolean;
  readonly reasons: string[];
}

/** Normalized bounding box, each coordinate in [0,1]. */
export interface BoundingBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Stage 2 output — the reusable **Detection Report**: image assessment (is a
 * garment present, where, how many), explicitly separate from attribute
 * extraction (ADR 0011, refinement 2).
 */
export interface DetectionReport {
  readonly garmentPresent: boolean;
  readonly confidence: number;
  readonly region: BoundingBox | null;
  readonly multiple: boolean;
  readonly notes: string[];
}

/**
 * Stage 3 output — raw, provider-vocabulary attributes. Loosely typed on
 * purpose; it is the un-normalized shape and is NEVER persisted to the domain.
 * Every field is nullable: a real model (per the extraction prompt) returns
 * `null` for anything it can't determine, so the normalizer must treat null and
 * absent identically.
 */
export interface RawGarmentAttributes {
  readonly category?: string | null;
  readonly subcategory?: string | null;
  readonly primaryColor?: string | null;
  readonly colors?:
    | readonly ({ name?: string | null; family?: string | null; hex?: string | null } | null)[]
    | null;
  readonly materials?:
    readonly ({ name?: string | null; percentage?: number | null } | null)[] | null;
  readonly pattern?: string | null;
  readonly formality?: string | null;
  readonly seasons?: readonly (string | null)[] | null;
  readonly occasions?: readonly (string | null)[] | null;
  readonly confidence?: Record<string, number> | null;
}

/** A single normalized, validated suggestion: canonical value + confidence. */
export interface NormalizedField<T> {
  readonly value: T;
  readonly confidence: number;
}

/**
 * Stage 4 output — canonical (RFC 0002) attributes, each with confidence.
 * Only members that passed validation appear; the rest are dropped and noted.
 */
export interface NormalizedAttributes {
  readonly attributes: Record<string, NormalizedField<unknown>>;
  readonly warnings: string[];
}

/**
 * Provenance persisted with every analysis (required): who produced it and with
 * which versions, so any suggestion is reproducible and auditable.
 */
export interface AiProvenance {
  readonly provider: string;
  readonly model: string;
  readonly detectionVersion: string;
  readonly promptVersion: string;
  readonly normalizationVersion: string;
  readonly analyzedAt: string;
}

/**
 * The `aiMetadata` envelope stored on `WardrobeItem` (JSON column; ADR 0011).
 * Holds normalized suggestions + provenance only — never raw provider output,
 * never a write to canonical columns.
 */
export interface AiMetadata {
  readonly schemaVersion: 1;
  readonly status: AnalysisStatus;
  readonly sourceImageId: string;
  readonly provenance: AiProvenance;
  readonly latencyMs?: number;
  readonly usage?: AiUsage;
  readonly detection?: { garmentPresent: boolean; confidence: number; multiple: boolean };
  readonly attributes?: Record<string, NormalizedField<unknown>>;
  readonly qualityReasons?: string[];
  readonly warnings?: string[];
  readonly review?: { verifiedAt: string | null };
}
