import { Inject, Injectable, Logger } from '@nestjs/common';
import { NotFoundError } from '@persona/shared';
import type { AvatarView, CreateAvatarRequest } from '@persona/types';
import { JOB_QUEUE } from '../../infra/queue/job-queue.port';
import type { JobQueue } from '../../infra/queue/job-queue.port';
import { STORAGE } from '../../infra/storage/storage.port';
import type { StoragePort } from '../../infra/storage/storage.port';
import { MediaService } from '../media/media.service';
import type { WardrobeImage } from '../media/domain/wardrobe-image.entity';
import { AVATAR_REPOSITORY, type Avatar, type AvatarRepository } from './entities/avatar.entity';
import { AvatarProviderError } from './providers/avatar-provider.interface';
import { AvatarValidationService, type SourceImageFacts } from './pipeline/validation.service';
import { AvatarPreprocessingService } from './pipeline/preprocessing.service';
import { AvatarReconstructionService } from './pipeline/reconstruction.service';
import { AvatarOptimizationService } from './pipeline/optimization.service';
import { AvatarStorageService } from './storage/avatar-storage.service';

/**
 * Orchestrates the avatar (digital twin) lifecycle. `create` accepts the job and
 * returns immediately (status `queued`); the pipeline runs off the request path
 * on the {@link JobQueue}: validate → preprocess → reconstruct (provider) →
 * optimise → store, advancing the avatar through `processing` → `ready`. Every
 * expected failure (bad photos, provider down, timeout, storage error) is caught
 * and recorded as `failed` with a friendly reason — the request never 500s.
 * Nothing here knows which provider produced the mesh (that's behind the port).
 */
@Injectable()
export class AvatarService {
  private readonly logger = new Logger(AvatarService.name);

  constructor(
    @Inject(JOB_QUEUE) private readonly queue: JobQueue,
    @Inject(AVATAR_REPOSITORY) private readonly repo: AvatarRepository,
    @Inject(STORAGE) private readonly storage: StoragePort,
    private readonly media: MediaService,
    private readonly validation: AvatarValidationService,
    private readonly preprocessing: AvatarPreprocessingService,
    private readonly reconstruction: AvatarReconstructionService,
    private readonly optimization: AvatarOptimizationService,
    private readonly assets: AvatarStorageService,
  ) {}

  /** Accept a generation job and return the queued avatar immediately. */
  async create(userId: string, req: CreateAvatarRequest): Promise<AvatarView> {
    const version = await this.repo.nextVersionForUser(userId);
    const avatar = await this.repo.create({
      userId,
      provider: this.reconstruction.providerName,
      version,
      heightCm: req.heightCm,
      weightKg: req.weightKg,
    });
    await this.queue.enqueue('avatar-generate', () => this.run(userId, avatar.id, version, req));
    return this.toView(avatar);
  }

  /** Regenerate = a fresh version from new photos (same async pipeline). */
  regenerate(userId: string, req: CreateAvatarRequest): Promise<AvatarView> {
    return this.create(userId, req);
  }

  async get(userId: string, id: string): Promise<AvatarView> {
    const avatar = await this.repo.findByIdForUser(id, userId);
    if (avatar === null) throw new NotFoundError('Avatar not found');
    return this.toView(avatar);
  }

  /** The caller's current (latest) avatar. */
  async getLatest(userId: string): Promise<AvatarView> {
    const avatar = await this.repo.latestForUser(userId);
    if (avatar === null) throw new NotFoundError('No avatar yet');
    return this.toView(avatar);
  }

  async remove(userId: string, id: string): Promise<void> {
    const avatar = await this.repo.findByIdForUser(id, userId);
    if (avatar === null) throw new NotFoundError('Avatar not found');
    await this.assets.deleteAssets(avatar);
    await this.repo.softDelete(id, userId);
  }

  /** The async pipeline body — safe off the request path; always terminal. */
  async run(
    userId: string,
    avatarId: string,
    version: number,
    req: CreateAvatarRequest,
  ): Promise<void> {
    try {
      await this.repo.update(avatarId, userId, { status: 'processing' });

      // Only the front photo is required; a side photo is an optional refinement.
      const front = await this.media.getImage(userId, req.frontImageId);
      const side =
        req.sideImageId !== undefined ? await this.media.getImage(userId, req.sideImageId) : null;

      // Stage 1 — validation (expected failure → recorded, not thrown).
      const verdict = this.validation.validate(facts(front), side !== null ? facts(side) : null);
      if (!verdict.acceptable) {
        await this.fail(userId, avatarId, verdict.reasons.join(' '));
        return;
      }

      const frontBytes = await this.storage.getObject(front.storageKey);
      const sideBytes = side !== null ? await this.storage.getObject(side.storageKey) : null;
      if (frontBytes === null || (side !== null && sideBytes === null)) {
        await this.fail(userId, avatarId, "We couldn't read your photo. Please retake it.");
        return;
      }

      // Stage 2 — preprocessing (bg removal → segmentation → pose normalise).
      const pf = await this.preprocessing.process(frontBytes);
      const ps = sideBytes !== null ? await this.preprocessing.process(sideBytes) : undefined;

      // Stage 3 — reconstruction (the provider; the only provider-aware step).
      const result = await this.reconstruction.reconstruct({
        userId,
        frontImage: pf,
        ...(ps !== undefined ? { sideImage: ps } : {}),
        ...(req.heightCm !== undefined ? { heightCm: req.heightCm } : {}),
        ...(req.weightKg !== undefined ? { weightKg: req.weightKg } : {}),
      });

      // Stage 4 — optimisation + store.
      const glb = this.optimization.optimize(result.meshGlb);
      const keys = await this.assets.store(userId, avatarId, version, {
        meshGlb: glb,
        previewPng: result.previewPng,
        format: 'glb',
      });

      await this.repo.update(avatarId, userId, {
        status: 'ready',
        provider: this.reconstruction.providerName,
        meshStorageKey: keys.meshStorageKey,
        previewStorageKey: keys.previewStorageKey,
        meshFormat: 'glb',
        metadata: result.metadata,
      });
      this.logger.log(
        `avatar ${avatarId} ready (provider=${this.reconstruction.providerName}, v${String(version)})`,
      );

      // Original photos are temporary inputs — remove their bytes by default.
      await this.assets.deleteSources(
        [front.storageKey, side?.storageKey].filter((k): k is string => k !== undefined),
      );
    } catch (err) {
      const reason =
        err instanceof AvatarProviderError
          ? friendlyProviderReason(err)
          : 'Something went wrong generating your avatar. Please try again.';
      this.logger.warn(`avatar ${avatarId} failed: ${(err as Error).message}`);
      await this.fail(userId, avatarId, reason);
    }
  }

  private async fail(userId: string, avatarId: string, reason: string): Promise<void> {
    await this.repo
      .update(avatarId, userId, { status: 'failed', failureReason: reason })
      .catch(() => undefined);
  }

  private async toView(avatar: Avatar): Promise<AvatarView> {
    const { meshUrl, previewUrl } = await this.assets.signedUrls(avatar);
    return {
      id: avatar.id,
      provider: avatar.provider,
      status: avatar.status,
      version: avatar.version,
      meshUrl,
      previewUrl,
      meshFormat: avatar.meshFormat,
      failureReason: avatar.failureReason,
      createdAt: avatar.createdAt.toISOString(),
      updatedAt: avatar.updatedAt.toISOString(),
    };
  }
}

function facts(image: WardrobeImage): SourceImageFacts {
  return {
    contentType: image.contentType,
    width: image.width,
    height: image.height,
    sizeBytes: image.sizeBytes,
    status: image.status,
  };
}

function friendlyProviderReason(err: AvatarProviderError): string {
  switch (err.reason) {
    case 'timeout':
      return 'Avatar generation took too long. Please try again.';
    case 'rate_limited':
      return 'The avatar service is busy right now. Please try again in a minute.';
    case 'low_confidence':
      return "We couldn't build a confident model from those photos. Try clearer, full-length shots.";
    case 'invalid_input':
      return 'Those photos could not be used. Please retake them following the guides.';
    default:
      return 'The avatar service is temporarily unavailable. Please try again shortly.';
  }
}
