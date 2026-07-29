import { Injectable } from '@nestjs/common';
import type { CanonicalBody, CanonicalHuman } from '@persona/types';
import type { Avatar } from '../entities/avatar.entity';
import type { AvatarGenerationOptions, AvatarVersionView } from '../interfaces/avatar.interfaces';
import { AvatarStorageService } from '../storage/avatar-storage.service';

/**
 * Builds immutable avatar-version artifacts: the provenance metadata stamped onto
 * a version at creation, and the client-facing {@link AvatarVersionView} (with
 * freshly-signed asset URLs and a stable {@link AvatarReference}). Centralising
 * this keeps versioning concerns in one place and out of the orchestration.
 */
@Injectable()
export class AvatarVersionFactory {
  constructor(private readonly assets: AvatarStorageService) {}

  /** Provenance recorded on the immutable version — traceability, never inputs to re-derive. */
  buildProvenance(
    human: CanonicalHuman,
    body: CanonicalBody,
    options: AvatarGenerationOptions,
    exporterFormat: string,
  ): Record<string, unknown> {
    return {
      twinId: options.twinId ?? null,
      generator: 'default-mesh-assembler',
      exporter: exporterFormat,
      bodyProvider: body.provider,
      bodyModelVersion: body.modelVersion,
      humanConfidence: human.confidence,
      humanSchemaVersion: human.schemaVersion,
      pipelineVersion: human.metadata.pipelineVersion,
    };
  }

  /** The thumbnail key is held in provenance so it round-trips through the record. */
  thumbnailKeyPatch(
    provenance: Record<string, unknown>,
    thumbnailStorageKey: string | null,
  ): Record<string, unknown> {
    return { ...provenance, thumbnailStorageKey };
  }

  async toView(avatar: Avatar): Promise<AvatarVersionView> {
    const md = (avatar.metadata ?? {}) as Record<string, unknown>;
    const { meshUrl, previewUrl } = await this.assets.signedUrls(avatar);
    const thumbnailUrl = await this.assets.signOne(
      typeof md.thumbnailStorageKey === 'string' ? md.thumbnailStorageKey : null,
    );
    const twinId = typeof md.twinId === 'string' ? md.twinId : null;
    return {
      id: avatar.id,
      twinId,
      version: avatar.version,
      status: 'ready',
      format: avatar.meshFormat,
      meshUrl,
      previewUrl,
      thumbnailUrl,
      provenance: md,
      createdAt: avatar.createdAt.toISOString(),
      reference: { avatarId: avatar.id, twinId, version: avatar.version },
    };
  }
}
