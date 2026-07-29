import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotFoundError } from '@persona/shared';
import type { AiImageRef } from '@persona/shared';
import type { ExtractedGarment, ExtractionResult } from '@persona/types';
import type { ServerEnv } from '@persona/config';
import { STORAGE } from '../../../infra/storage/storage.port';
import type { StoragePort } from '../../../infra/storage/storage.port';
import { MediaService } from '../../media/media.service';
import { AttributeExtractor } from './attribute-extractor';
import { AttributeNormalizer } from './attribute-normalizer';
import { ImageQualityGate } from './image-quality.gate';
import { GarmentCropper } from './detection/garment-cropper';
import {
  GARMENT_DETECTION_PROVIDER,
  type DetectionProviderResult,
  type GarmentDetectionProvider,
} from './detection/garment-detection.provider';

/** Cap on garments catalogued from one image — a safety bound on cost/time. */
const MAX_GARMENTS = 12;

/**
 * Multi-garment extraction pipeline. One uploaded image → many independent
 * garment candidates. Stages: quality gate → detection (modular provider) →
 * crop each detected box → catalogue each crop with the existing extractor +
 * normalizer. The source photo is treated as *temporary analysis input*; every
 * crop is a standalone image that becomes a wardrobe asset only if the user
 * accepts it. Detection sits behind a port, so the provider is swappable without
 * touching this pipeline.
 */
@Injectable()
export class GarmentExtractionService {
  private readonly logger = new Logger(GarmentExtractionService.name);

  constructor(
    private readonly config: ConfigService<ServerEnv, true>,
    @Inject(STORAGE) private readonly storage: StoragePort,
    private readonly media: MediaService,
    private readonly quality: ImageQualityGate,
    @Inject(GARMENT_DETECTION_PROVIDER) private readonly detector: GarmentDetectionProvider,
    private readonly cropper: GarmentCropper,
    private readonly extractor: AttributeExtractor,
    private readonly normalizer: AttributeNormalizer,
  ) {}

  async extract(userId: string, imageId: string): Promise<ExtractionResult> {
    if (!this.config.get('VISION_ENABLED', { infer: true })) {
      throw new NotFoundError('Vision analysis is not enabled.');
    }

    const image = await this.media.getImage(userId, imageId); // validates ownership

    // Stage 1 — quality gate (before any AI call).
    const quality = this.quality.assess({
      contentType: image.contentType,
      sizeBytes: image.sizeBytes,
      width: image.width,
      height: image.height,
      status: image.status,
    });
    if (!quality.acceptable) {
      return { sourceImageId: imageId, garments: [], rejected: quality.reasons };
    }

    const ref: AiImageRef = { storageKey: image.storageKey, contentType: image.contentType };

    // Stage 2 — detection (modular provider): every garment's bounding box.
    // A provider failure (e.g. a rate-limited vision quota) yields a friendly,
    // retryable result rather than a 500 — the client is never left hanging.
    let detection: DetectionProviderResult;
    try {
      detection = await this.detector.detect(ref);
    } catch (err) {
      this.logger.warn(`detection failed for image ${imageId}: ${(err as Error).message}`);
      return {
        sourceImageId: imageId,
        garments: [],
        rejected: ["Couldn't scan the photo just now — the detector is busy. Please try again."],
      };
    }
    this.logger.log(
      `extraction: ${detection.provider}/${detection.model} found ${detection.garments.length} ` +
        `garment(s) in image ${imageId} (${detection.latencyMs}ms)`,
    );

    // Stages 3–4 — crop each box, then catalogue each crop independently.
    // Sequential on purpose: parallel extraction bursts the free-tier vision
    // quota (429s), which would degrade most crops to manual entry. One garment
    // at a time keeps cataloguing reliable; a failure isolates to its own crop.
    const candidates = [...detection.garments]
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, MAX_GARMENTS);
    const garments: ExtractedGarment[] = [];
    for (const g of candidates) {
      const extracted = await this.cropAndCatalogue(userId, image.storageKey, g);
      if (extracted !== null) garments.push(extracted);
    }

    return { sourceImageId: imageId, garments, rejected: null };
  }

  /** Crop one detected garment and catalogue the crop; null if the crop failed. */
  private async cropAndCatalogue(
    userId: string,
    sourceKey: string,
    detected: {
      boundingBox: ExtractedGarment['boundingBox'];
      confidence: number;
      label: string | null;
    },
  ): Promise<ExtractedGarment | null> {
    const crop = await this.cropper.crop(userId, sourceKey, detected.boundingBox);
    if (crop === null) return null;

    const cropUrl = await this.storage.createDownloadUrl(crop.storageKey).catch(() => null);

    // Catalogue the crop with the existing pipeline; degrade to manual entry on failure.
    let attributes: ExtractedGarment['attributes'] = {};
    const warnings: string[] = [];
    try {
      const ref: AiImageRef = { storageKey: crop.storageKey, contentType: crop.contentType };
      const extraction = await this.extractor.extract(ref);
      const normalized = this.normalizer.normalize(extraction.data);
      attributes = normalized.attributes as ExtractedGarment['attributes'];
      warnings.push(...normalized.warnings);
    } catch (err) {
      this.logger.warn(`catalogue failed for crop ${crop.id}: ${(err as Error).message}`);
      warnings.push('Automatic cataloguing failed — add the details manually.');
    }

    return {
      cropImageId: crop.id,
      cropUrl,
      boundingBox: detected.boundingBox,
      confidence: detected.confidence,
      label: detected.label,
      attributes,
      warnings,
    };
  }
}
