/**
 * Human Core — canonical, provider-INDEPENDENT domain models (ADR-011).
 *
 * `CanonicalHuman` is Persona's single source of truth about a person's body.
 * EVERY downstream consumer (Stylist, Virtual Try-On, Sizing, Shopping, Brand
 * APIs) reads this — never a body-model implementation's output (Anny /
 * MakeHuman / a future model). Body models sit behind `BodyModelProvider` and
 * their results are normalised back into these shapes, so swapping the
 * reconstruction technology changes nothing downstream. The Digital Twin (the
 * rigged GLB) is an *output* built from these — not the core itself.
 */

/**
 * Stage-based progress for a long-running twin generation job. The worker emits
 * these so the mobile app shows *what* the AI is doing (not a generic spinner).
 * Ordered; `ready`/`failed` are terminal.
 */
export const TWIN_STAGES = [
  'queued',
  'validating',
  'segmenting',
  'human_parsing',
  'pose_estimation',
  'depth_estimation',
  'body_reconstruction',
  'rigging',
  'exporting',
  'ready',
  'failed',
] as const;
export type TwinStage = (typeof TWIN_STAGES)[number];

/** Human-readable labels for the mobile progress UI. */
export const TWIN_STAGE_LABELS: Record<TwinStage, string> = {
  queued: 'Queued',
  validating: 'Checking your photos',
  segmenting: 'Isolating you from the background',
  human_parsing: 'Understanding body parts',
  pose_estimation: 'Reading your pose',
  depth_estimation: 'Estimating depth',
  body_reconstruction: 'Building your body',
  rigging: 'Adding a skeleton',
  exporting: 'Finishing your model',
  ready: 'Ready',
  failed: 'Something went wrong',
};

/** Which stages are terminal (job no longer running). */
export const TWIN_TERMINAL_STAGES: readonly TwinStage[] = ['ready', 'failed'];

/** A progress event streamed while a twin generates. */
export interface TwinProgress {
  readonly stage: TwinStage;
  /** 0..100 overall. */
  readonly pct: number;
  readonly message: string;
}

/** One estimated measurement with the confidence the pipeline assigns it. */
export interface CanonicalMeasurement {
  /** Centimetres. */
  readonly valueCm: number;
  /** 0..1 — how much to trust this value (drives "ask for more photos"). */
  readonly confidence: number;
}

/** Proportion descriptors used by styling/fit reasoning (ratios are unitless). */
export interface BodyShapeDescriptors {
  readonly shoulderWidthCm: number | null;
  /** Torso length ÷ height. */
  readonly torsoRatio: number | null;
  /** Leg length ÷ height. */
  readonly legRatio: number | null;
  readonly bmi: number | null;
  /** Coarse, descriptive build (e.g. "slim" | "average" | "broad") — never gendered. */
  readonly build: string | null;
}

/** A detected pose for one captured view (keypoints normalised to [0,1]). */
export interface CanonicalPose {
  readonly view: string;
  readonly keypoints: readonly {
    readonly name: string;
    readonly x: number;
    readonly y: number;
    readonly z: number | null;
    readonly score: number;
  }[];
}

export const CANONICAL_HUMAN_SCHEMA_VERSION = 1;

/**
 * The source-of-truth human representation. Additive + versioned so new signals
 * (e.g. Phase-2 face identity) extend it without breaking consumers (ADR-011).
 */
export interface CanonicalHuman {
  readonly schemaVersion: number;
  readonly heightCm: number;
  readonly weightKg: number | null;
  /** Keyed by measurement site ("chest","waist","hip","inseam","shoulder",…). */
  readonly estimatedMeasurements: Readonly<Record<string, CanonicalMeasurement>>;
  readonly bodyShape: BodyShapeDescriptors;
  readonly pose: readonly CanonicalPose[];
  /** Storage key/ref to the segmentation mask — never bytes. */
  readonly segmentationRef: string | null;
  /** Overall confidence 0..1 (low ⇒ request more/better photos). */
  readonly confidence: number;
  readonly metadata: {
    readonly pipelineVersion: string;
    readonly perceptionProvider: string;
    /** Which BodyModelProvider refined this (null before the body stage). */
    readonly bodyModelProvider: string | null;
  };
}

/**
 * Provider-agnostic body output from a `BodyModelProvider`. Consumed only by the
 * Human Core to build the twin asset + refine `CanonicalHuman` — never by
 * feature modules. Concrete providers (Anny/MakeHuman) map their native output
 * into this shape; `shapeParams` stays opaque (provider-specific), everything
 * else is canonical.
 */
export interface CanonicalBody {
  readonly provider: string;
  readonly modelVersion: string;
  readonly meshFormat: string;
  /** Storage key of the generated body mesh (worker writes it); null in skeleton/mock. */
  readonly meshRef: string | null;
  /** Provider-native fitted parameters — opaque; never interpreted downstream. */
  readonly shapeParams: Readonly<Record<string, number>>;
  /** Measurements the body fit refines/derives, folded back into CanonicalHuman. */
  readonly refinedMeasurements: Readonly<Record<string, CanonicalMeasurement>>;
  readonly rig: {
    readonly skeleton: string;
    readonly boneCount: number;
    readonly blendshapeCount: number;
  } | null;
  readonly metadata: Record<string, unknown>;
}
