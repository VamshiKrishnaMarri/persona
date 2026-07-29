import { Module } from '@nestjs/common';
import { AvatarController } from './avatar.controller';
import { AvatarService } from './avatar.service';
import { AVATAR_REPOSITORY } from './entities/avatar.entity';
import { GlbExporter } from './exporters/glb.exporter';
import { DefaultMeshAssembler } from './generators/mesh-assembler';
import { InMemoryAvatarRepository } from './infra/in-memory-avatar.repository';
import {
  ASSET_EXPORTER,
  MESH_ASSEMBLER,
  PREVIEW_RENDERER,
  SPEC_RASTERIZER,
} from './interfaces/avatar.interfaces';
import { DefaultPreviewRenderer } from './previews/preview.builder';
import { SvgSpecRasterizer } from './renderers/svg-spec.rasterizer';
import { AvatarStorageService } from './storage/avatar-storage.service';
import { AvatarVersionFactory } from './versions/avatar-version.factory';

/**
 * Avatar (Digital Twin) module — a PURE OUTPUT capability. It converts the
 * `CanonicalHuman` + `CanonicalBody` produced by Human Core into immutable visual
 * assets (GLB, preview, thumbnail, versioned reference). It performs NO
 * reconstruction/perception/measurement and references NO AI model — those live
 * exclusively in Human Core. The dependency direction is strictly
 * Human Core → Avatar → consumers; this module imports nothing from Human Core
 * (it receives canonical objects across the wire) and only relies on global infra
 * (STORAGE).
 *
 * Every capability is a swap point behind a port, so future formats/renderers
 * (USDZ/FBX, GL renderer, clothing/hair/animation) plug in with no change here:
 * - `MESH_ASSEMBLER`   — canonical → renderable spec (pure transform)
 * - `ASSET_EXPORTER`   — spec → transportable mesh asset (GLB today)
 * - `SPEC_RASTERIZER`  — spec → one raster (SVG/sharp today; GL later)
 * - `PREVIEW_RENDERER` — spec → preview + thumbnail deliverables
 * - `AVATAR_REPOSITORY`— persistence (in-memory today; Prisma is a drop-in)
 */
@Module({
  controllers: [AvatarController],
  providers: [
    AvatarService,
    AvatarStorageService,
    AvatarVersionFactory,
    { provide: MESH_ASSEMBLER, useClass: DefaultMeshAssembler },
    { provide: ASSET_EXPORTER, useClass: GlbExporter },
    { provide: SPEC_RASTERIZER, useClass: SvgSpecRasterizer },
    { provide: PREVIEW_RENDERER, useClass: DefaultPreviewRenderer },
    { provide: AVATAR_REPOSITORY, useClass: InMemoryAvatarRepository },
  ],
  exports: [AvatarService],
})
export class AvatarModule {}
