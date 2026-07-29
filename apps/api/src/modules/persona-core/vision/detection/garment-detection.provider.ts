import type { AiImageRef, AiUsage } from '@persona/shared';
import type { DetectedGarment } from '@persona/types';

/** What a detection provider returns for one image, with cost/latency provenance. */
export interface DetectionProviderResult {
  readonly garments: DetectedGarment[];
  readonly provider: string;
  readonly model: string;
  readonly usage: AiUsage;
  readonly latencyMs: number;
}

/**
 * The provider-agnostic garment-detection boundary. The extraction pipeline
 * depends ONLY on this port, so the detector (Gemini today; OpenAI or a custom
 * vision model tomorrow) can be swapped by binding a different implementation —
 * the crop → catalogue → review pipeline never changes. Mirrors the AI gateway
 * pattern (docs/0007-ai.md).
 */
export interface GarmentDetectionProvider {
  /** A stable identifier for provenance (e.g. `gemini`, `openai`, `yolo-v8`). */
  readonly name: string;
  /** Locate every wearable garment in the image (normalised bounding boxes). */
  detect(image: AiImageRef): Promise<DetectionProviderResult>;
}

/** DI token for the detection provider (config-selectable, like `AI_GATEWAY`). */
export const GARMENT_DETECTION_PROVIDER = Symbol('GARMENT_DETECTION_PROVIDER');
