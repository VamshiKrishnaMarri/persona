import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotFoundError } from '@persona/shared';
import type { AiImageRef, AiUsage } from '@persona/shared';
import type { ServerEnv } from '@persona/config';
import { JOB_QUEUE } from '../../../infra/queue/job-queue.port';
import type { JobQueue } from '../../../infra/queue/job-queue.port';
import { MediaService } from '../../media/media.service';
import { WardrobeService } from '../../wardrobe/wardrobe.service';
import type { AiMetadata, AiProvenance } from './contracts';
import { AttributeExtractor } from './attribute-extractor';
import { AttributeNormalizer, NORMALIZATION_VERSION } from './attribute-normalizer';
import { GarmentDetector } from './garment-detector';
import { ImageQualityGate } from './image-quality.gate';
import { DETECTION_VERSION, EXTRACTION_PROMPT_VERSION } from './prompts';

/** What the analysis endpoint returns immediately (the work runs async). */
export interface AnalysisAccepted {
  readonly itemId: string;
  readonly imageId: string;
  readonly status: 'pending';
}

/**
 * The five-stage garment-analysis pipeline (ADR 0011), orchestrated by Persona
 * Core (ADR 0004). Stages: quality gate → detection → extraction → Persona
 * normalization & validation → persist suggestions. It writes ONLY `aiMetadata`
 * (suggestions) and the image's structured `detectionMeta` — never canonical
 * columns and never raw provider output. Human verification (persistence to the
 * domain) is a separate, user-initiated step in the Wardrobe module.
 */
@Injectable()
export class GarmentAnalysisService {
  private readonly logger = new Logger(GarmentAnalysisService.name);

  constructor(
    private readonly config: ConfigService<ServerEnv, true>,
    @Inject(JOB_QUEUE) private readonly queue: JobQueue,
    private readonly media: MediaService,
    private readonly wardrobe: WardrobeService,
    private readonly quality: ImageQualityGate,
    private readonly detector: GarmentDetector,
    private readonly extractor: AttributeExtractor,
    private readonly normalizer: AttributeNormalizer,
  ) {}

  /** Validate ownership, mark the item pending, and enqueue the async pipeline. */
  async requestAnalysis(
    userId: string,
    itemId: string,
    imageId: string,
  ): Promise<AnalysisAccepted> {
    if (!this.config.get('VISION_ENABLED', { infer: true })) {
      throw new NotFoundError('Vision analysis is not enabled.');
    }
    // Validate both belong to the caller (throws NotFoundError otherwise).
    await this.media.getImage(userId, imageId);
    await this.wardrobe.recordAnalysis(userId, itemId, this.pending(imageId));

    await this.queue.enqueue('garment-analysis', () => this.run(userId, itemId, imageId));
    return { itemId, imageId, status: 'pending' };
  }

  /** The job body — safe to run off the request path; persists a terminal state. */
  async run(userId: string, itemId: string, imageId: string): Promise<void> {
    try {
      const image = await this.media.getImage(userId, imageId);

      // Stage 1 — quality gate (before any AI call).
      const quality = this.quality.assess({
        contentType: image.contentType,
        sizeBytes: image.sizeBytes,
        width: image.width,
        height: image.height,
        status: image.status,
      });
      if (!quality.acceptable) {
        await this.wardrobe.recordAnalysis(userId, itemId, {
          ...this.pending(imageId),
          status: 'rejected_quality',
          qualityReasons: quality.reasons,
        });
        await this.media.recordDetection(userId, imageId, {
          quality,
          provenance: this.baseProvenance('none', ''),
        });
        return;
      }

      const ref: AiImageRef = { storageKey: image.storageKey, contentType: image.contentType };

      // Stage 2 — detection (Detection Report).
      const detection = await this.detector.detect(ref);
      // Stage 3 — extraction (raw provider attributes; never persisted directly).
      const extraction = await this.extractor.extract(ref);
      // Stage 4 — Persona normalization + validation (anti-corruption).
      const normalized = this.normalizer.normalize(extraction.data);

      const provenance = this.baseProvenance(extraction.provider, extraction.model);
      const usage = sumUsage(detection.usage, extraction.usage);

      const meta: AiMetadata = {
        schemaVersion: 1,
        status: 'suggested',
        sourceImageId: imageId,
        provenance,
        latencyMs: detection.latencyMs + extraction.latencyMs,
        usage,
        detection: {
          garmentPresent: detection.data.garmentPresent,
          confidence: detection.data.confidence,
          multiple: detection.data.multiple,
        },
        attributes: normalized.attributes,
        warnings: normalized.warnings,
        review: { verifiedAt: null },
      };

      // Persist suggestions (aiMetadata) + the structured detection record.
      await this.wardrobe.recordAnalysis(userId, itemId, meta);
      await this.media.recordDetection(userId, imageId, {
        detection: detection.data,
        quality,
        provenance,
      });
    } catch (err: unknown) {
      this.logger.error(
        `Analysis failed for item ${itemId}: ${err instanceof Error ? err.message : String(err)}`,
      );
      // Graceful terminal state — the item remains a normal manual item.
      await this.wardrobe
        .recordAnalysis(userId, itemId, { ...this.pending(imageId), status: 'failed' })
        .catch(() => undefined);
    }
  }

  private pending(imageId: string): AiMetadata {
    return {
      schemaVersion: 1,
      status: 'pending',
      sourceImageId: imageId,
      provenance: this.baseProvenance('pending', ''),
      review: { verifiedAt: null },
    };
  }

  private baseProvenance(provider: string, model: string): AiProvenance {
    return {
      provider,
      model,
      detectionVersion: DETECTION_VERSION,
      promptVersion: EXTRACTION_PROMPT_VERSION,
      normalizationVersion: NORMALIZATION_VERSION,
      analyzedAt: new Date().toISOString(),
    };
  }
}

function sumUsage(a: AiUsage, b: AiUsage): AiUsage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    imageUnits: (a.imageUnits ?? 0) + (b.imageUnits ?? 0),
  };
}
