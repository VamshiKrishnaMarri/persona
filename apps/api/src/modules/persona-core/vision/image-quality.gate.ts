import { Injectable } from '@nestjs/common';
import { MAX_UPLOAD_BYTES, isAllowedImageContentType } from '../../media/allowed-content-types';
import type { QualityReport } from './contracts';

/** What the quality gate needs — sourced from the stored image reference. */
export interface QualityInput {
  readonly contentType: string;
  readonly sizeBytes: number | null;
  readonly width: number | null;
  readonly height: number | null;
  readonly status: string;
}

const MIN_BYTES = 1024; // 1 KB — smaller is not a real photo
const MIN_DIMENSION = 256; // px, per side
const MIN_ASPECT = 0.2;
const MAX_ASPECT = 5;

/**
 * Stage 1 — image-quality gate (ADR 0011, refinement 1). Cheap, deterministic,
 * metadata-based checks that run BEFORE any model call, so an unusable image is
 * never sent to a provider. Pixel-level blur/exposure analysis is a documented
 * follow-up (needs an image-decoding dependency); this gate uses the metadata
 * captured at upload and is safe to extend.
 */
@Injectable()
export class ImageQualityGate {
  assess(input: QualityInput): QualityReport {
    const reasons: string[] = [];

    if (input.status !== 'uploaded' && input.status !== 'processed') {
      reasons.push('image bytes have not been confirmed uploaded');
    }
    if (!isAllowedImageContentType(input.contentType)) {
      reasons.push(`unsupported content type: ${input.contentType}`);
    }
    if (input.sizeBytes === null || input.sizeBytes < MIN_BYTES) {
      reasons.push('image is too small to be a usable photo');
    }
    if (input.sizeBytes !== null && input.sizeBytes > MAX_UPLOAD_BYTES) {
      reasons.push('image exceeds the maximum size');
    }
    if (input.width !== null && input.height !== null) {
      if (input.width < MIN_DIMENSION || input.height < MIN_DIMENSION) {
        reasons.push(`resolution below ${MIN_DIMENSION}px per side`);
      }
      const aspect = input.width / input.height;
      if (aspect < MIN_ASPECT || aspect > MAX_ASPECT) {
        reasons.push('aspect ratio is implausible for a garment photo');
      }
    }

    return { acceptable: reasons.length === 0, reasons };
  }
}
