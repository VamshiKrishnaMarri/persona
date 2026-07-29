import { Injectable } from '@nestjs/common';

/** Minimal technical facts about a source photo (from the Media record). */
export interface SourceImageFacts {
  readonly contentType: string;
  readonly width: number | null;
  readonly height: number | null;
  readonly sizeBytes: number | null;
  readonly status: string;
}

export interface ValidationResult {
  readonly acceptable: boolean;
  readonly reasons: string[];
}

/** A full-body shot should be reasonably high-res and portrait-oriented. */
const MIN_WIDTH = 400;
const MIN_HEIGHT = 600;
const MIN_BYTES = 20 * 1024; // 20 KB — smaller usually means blurry/degraded

/**
 * Stage 1 — validation. Isolated + deterministic: checks the two source photos
 * are usable before any expensive pipeline work, returning friendly, actionable
 * reasons (never throwing for expected problems). Technical gates run here;
 * richer pose/lighting checks (crossed arms, sitting, mirror cut-offs) plug in
 * as an optional AI vision step behind the same result shape.
 */
@Injectable()
export class AvatarValidationService {
  /** Validate a single view; `view` labels the reasons ("Front"/"Side"). */
  validateImage(view: string, f: SourceImageFacts): string[] {
    const reasons: string[] = [];
    if (f.status !== 'uploaded' && f.status !== 'processed') {
      reasons.push(`${view} photo hasn't finished uploading.`);
      return reasons;
    }
    if (!f.contentType.startsWith('image/')) {
      reasons.push(`${view} photo isn't a supported image.`);
    }
    if (f.width !== null && f.height !== null) {
      if (f.width < MIN_WIDTH || f.height < MIN_HEIGHT) {
        reasons.push(`${view} photo is too low-resolution — use a clear, full-length shot.`);
      } else if (f.width > f.height) {
        reasons.push(
          `${view} photo looks landscape — hold the phone upright for a full-length portrait.`,
        );
      }
    }
    if (f.sizeBytes !== null && f.sizeBytes < MIN_BYTES) {
      reasons.push(`${view} photo looks blurry or too compressed — retake it in good lighting.`);
    }
    return reasons;
  }

  /** Validate the front view (and the side view when one was provided). */
  validate(front: SourceImageFacts, side: SourceImageFacts | null): ValidationResult {
    const reasons = [
      ...this.validateImage('Front', front),
      ...(side !== null ? this.validateImage('Side', side) : []),
    ];
    return { acceptable: reasons.length === 0, reasons };
  }
}
