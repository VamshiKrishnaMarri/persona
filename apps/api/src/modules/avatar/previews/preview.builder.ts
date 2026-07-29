import { Inject, Injectable } from '@nestjs/common';
import {
  type AvatarGenerationOptions,
  type AvatarMeshSpec,
  type PreviewRenderer,
  type RenderedPreview,
  SPEC_RASTERIZER,
  type SpecRasterizer,
} from '../interfaces/avatar.interfaces';

const DEFAULT_PREVIEW_EDGE = 800;
const THUMBNAIL: { width: number; height: number } = { width: 256, height: 320 };

/**
 * Default {@link PreviewRenderer}. Owns *which* preview deliverables Avatar ships
 * — a full portrait preview plus a fixed thumbnail — and delegates the actual
 * pixels to a {@link SpecRasterizer}. Pure output: no human data, no model.
 */
@Injectable()
export class DefaultPreviewRenderer implements PreviewRenderer {
  constructor(@Inject(SPEC_RASTERIZER) private readonly raster: SpecRasterizer) {}

  async render(spec: AvatarMeshSpec, options: AvatarGenerationOptions): Promise<RenderedPreview> {
    const edge = options.previewSize ?? DEFAULT_PREVIEW_EDGE;
    const [preview, thumbnail] = await Promise.all([
      this.raster.rasterize(spec, { width: Math.round(edge * 0.8), height: edge }),
      this.raster.rasterize(spec, THUMBNAIL),
    ]);
    return { preview, thumbnail };
  }
}
