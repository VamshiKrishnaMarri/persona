import { Inject, Injectable, Logger } from '@nestjs/common';
import { NotFoundError } from '@persona/shared';
import type { CanonicalBody, CanonicalHuman } from '@persona/types';
import { AVATAR_REPOSITORY, type AvatarRepository } from './entities/avatar.entity';
import { AvatarStorageService } from './storage/avatar-storage.service';
import { AvatarVersionFactory } from './versions/avatar-version.factory';
import {
  ASSET_EXPORTER,
  AvatarGenerationOptions,
  InvalidCanonicalInputError,
  MESH_ASSEMBLER,
  PREVIEW_RENDERER,
  type AssetExporter,
  type AvatarVersionView,
  type MeshAssembler,
  type PreviewRenderer,
} from './interfaces/avatar.interfaces';

/**
 * Avatar — a PURE OUTPUT module. It converts a `CanonicalHuman` + `CanonicalBody`
 * (owned + produced by Human Core) into immutable visual assets: GLB, preview,
 * thumbnail, and a versioned reference. It performs NO reconstruction,
 * perception, measurement, or body analysis, and references NO AI model — those
 * live exclusively in Human Core. Every generation is a new immutable
 * `AvatarVersion`; nothing is mutated in place. Dependency direction is strictly
 * Human Core → Avatar → consumers.
 */
@Injectable()
export class AvatarService {
  private readonly logger = new Logger(AvatarService.name);

  constructor(
    @Inject(AVATAR_REPOSITORY) private readonly repo: AvatarRepository,
    @Inject(MESH_ASSEMBLER) private readonly assembler: MeshAssembler,
    @Inject(ASSET_EXPORTER) private readonly exporter: AssetExporter,
    @Inject(PREVIEW_RENDERER) private readonly renderer: PreviewRenderer,
    private readonly assets: AvatarStorageService,
    private readonly versions: AvatarVersionFactory,
  ) {}

  /** Generate a new immutable avatar version from the canonical inputs. */
  async generate(
    userId: string,
    human: CanonicalHuman,
    body: CanonicalBody,
    options: AvatarGenerationOptions = {},
  ): Promise<AvatarVersionView> {
    validateCanonicalInputs(human, body); // throws InvalidCanonicalInputError (no persistence yet)

    const version = await this.repo.nextVersionForUser(userId);
    const record = await this.repo.create({ userId, provider: body.provider, version });
    try {
      const spec = this.assembler.assemble(human, body, options);
      const asset = await this.exporter.export(spec);
      const rendered = await this.renderer.render(spec, options);
      const keys = await this.assets.store(userId, record.id, version, {
        meshGlb: asset.bytes,
        previewPng: rendered.preview,
        thumbnailPng: rendered.thumbnail,
        format: asset.format,
      });
      const provenance = this.versions.buildProvenance(human, body, options, asset.format);
      const ready = await this.repo.update(record.id, userId, {
        status: 'ready',
        provider: body.provider,
        meshStorageKey: keys.meshStorageKey,
        previewStorageKey: keys.previewStorageKey,
        meshFormat: asset.format,
        metadata: this.versions.thumbnailKeyPatch(provenance, keys.thumbnailStorageKey),
      });
      this.logger.log(
        `avatar ${record.id} v${String(version)} ready (${asset.format}, body=${body.provider})`,
      );
      return this.versions.toView(ready);
    } catch (err) {
      // Failure recovery: never leave a dangling version.
      await this.repo.softDelete(record.id, userId).catch(() => undefined);
      this.logger.warn(`avatar generation failed: ${(err as Error).message}`);
      throw err;
    }
  }

  async get(userId: string, id: string): Promise<AvatarVersionView> {
    const avatar = await this.repo.findByIdForUser(id, userId);
    if (avatar === null) throw new NotFoundError('Avatar not found');
    return this.versions.toView(avatar);
  }

  async getLatest(userId: string): Promise<AvatarVersionView> {
    const avatar = await this.repo.latestForUser(userId);
    if (avatar === null) throw new NotFoundError('No avatar yet');
    return this.versions.toView(avatar);
  }

  /** All immutable versions (newest first). */
  async listVersions(userId: string): Promise<AvatarVersionView[]> {
    const rows = await this.repo.listForUser(userId);
    return Promise.all(rows.map((a) => this.versions.toView(a)));
  }

  async remove(userId: string, id: string): Promise<void> {
    const avatar = await this.repo.findByIdForUser(id, userId);
    if (avatar === null) throw new NotFoundError('Avatar not found');
    await this.assets.deleteAssets(avatar);
    const thumb = (avatar.metadata as { thumbnailStorageKey?: string } | null)?.thumbnailStorageKey;
    if (typeof thumb === 'string') await this.assets.deleteSources([thumb]);
    await this.repo.softDelete(id, userId);
  }
}

/** Guards the only inputs Avatar accepts. Rejects malformed canonical data. */
function validateCanonicalInputs(human: CanonicalHuman, body: CanonicalBody): void {
  if (
    human === null ||
    human === undefined ||
    typeof human.heightCm !== 'number' ||
    !Number.isFinite(human.heightCm) ||
    human.heightCm <= 0
  ) {
    throw new InvalidCanonicalInputError('CanonicalHuman is missing a valid height.');
  }
  if (typeof human.schemaVersion !== 'number') {
    throw new InvalidCanonicalInputError('CanonicalHuman has no schemaVersion.');
  }
  if (
    body === null ||
    body === undefined ||
    typeof body.provider !== 'string' ||
    body.provider === ''
  ) {
    throw new InvalidCanonicalInputError('CanonicalBody is missing a provider.');
  }
}
