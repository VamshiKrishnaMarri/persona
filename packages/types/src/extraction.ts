/**
 * Multi-garment extraction vocabulary.
 *
 * A single uploaded image (e.g. a full-body photo) may contain several garments.
 * The pipeline detects each wearable item, crops it into its own image, and
 * catalogues every crop independently. The original photo is *temporary analysis
 * input* — it never becomes a wardrobe asset; each garment's crop does. These
 * shapes are the contract between the extraction API and the review UI.
 */

/** A normalised bounding box; every coordinate is a fraction of the image in [0,1]. */
export interface BoundingBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** A garment the detector located in the source image (provider-agnostic). */
export interface DetectedGarment {
  readonly boundingBox: BoundingBox;
  readonly confidence: number;
  /** Coarse detector label ("top", "bottom", "footwear", …); null if unsure. */
  readonly label: string | null;
}

/** One AI-suggested attribute with the model's confidence (normalised, validated). */
export interface SuggestedAttribute {
  readonly value: unknown;
  readonly confidence: number;
}

/** Normalised attribute suggestions keyed by canonical field name. */
export type SuggestedAttributes = Record<string, SuggestedAttribute>;

/**
 * A detected garment after cropping + independent cataloguing: its own image and
 * the attributes Gemini read from the crop. This is a *candidate* the user
 * reviews and accepts (or deselects) — nothing is a wardrobe item until accepted.
 */
export interface ExtractedGarment {
  /** The crop's own stored image id — becomes this garment's wardrobe asset when saved. */
  readonly cropImageId: string;
  /** Signed URL to preview the crop. */
  readonly cropUrl: string | null;
  readonly boundingBox: BoundingBox;
  readonly confidence: number;
  readonly label: string | null;
  /** Suggested attributes catalogued from the crop; empty if extraction failed. */
  readonly attributes: SuggestedAttributes;
  readonly warnings: string[];
}

/** The result of extracting every garment from one source image. */
export interface ExtractionResult {
  /** The original (temporary) source image id — not a wardrobe asset. */
  readonly sourceImageId: string;
  readonly garments: readonly ExtractedGarment[];
  /** Quality-gate reasons when the whole image was unusable; else null. */
  readonly rejected: string[] | null;
}
