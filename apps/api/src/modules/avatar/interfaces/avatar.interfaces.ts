import type { CanonicalBody, CanonicalHuman } from '@persona/types';

/**
 * Avatar module contracts. Avatar is a PURE OUTPUT module: it converts a
 * `CanonicalHuman` + `CanonicalBody` (produced by Human Core) into visual assets.
 * It performs NO reconstruction, perception, measurement, or body analysis, and
 * references NO AI model. Every capability (export formats, renderers, future
 * hair/clothing/animation) plugs in behind these ports — Human Core never changes.
 */

/** Caller options — never carry human data; only rendering/export choices. */
export interface AvatarGenerationOptions {
  /** Mesh container format (glb today; usdz/fbx plug in behind AssetExporter). */
  readonly format?: string;
  /** Preview raster longest edge, px. */
  readonly previewSize?: number;
  /** Source twin id, if this avatar is generated from a stored twin (for the reference). */
  readonly twinId?: string;
}

/**
 * A provider-agnostic, renderable spec ASSEMBLED from the canonical inputs — the
 * only thing exporters/renderers see. Assembly reads canonical values; it never
 * estimates them.
 */
export interface AvatarMeshSpec {
  readonly heightM: number;
  readonly widthM: number;
  readonly depthM: number;
  readonly material: { readonly baseColorHex: string; readonly roughness: number };
  readonly caption: string;
  readonly source: { readonly bodyProvider: string; readonly confidence: number };
}

/** Assembles canonical inputs into a renderable mesh spec (pure transform). */
export interface MeshAssembler {
  assemble(
    human: CanonicalHuman,
    body: CanonicalBody,
    options: AvatarGenerationOptions,
  ): AvatarMeshSpec;
}
export const MESH_ASSEMBLER = Symbol('MESH_ASSEMBLER');

export interface ExportedAsset {
  readonly bytes: Buffer;
  readonly format: string;
  readonly contentType: string;
}

/** Exports a mesh spec to a transportable asset. GLB today; USDZ/FBX are new adapters. */
export interface AssetExporter {
  readonly format: string;
  export(spec: AvatarMeshSpec): Promise<ExportedAsset>;
}
export const ASSET_EXPORTER = Symbol('ASSET_EXPORTER');

/** Target raster dimensions, px. */
export interface RasterSize {
  readonly width: number;
  readonly height: number;
}

/**
 * Low-level rendering primitive: rasterize a mesh spec to a single PNG at the
 * given size. The `renderers/` layer owns *how* a spec becomes pixels (SVG/sharp
 * today; a GL/offscreen renderer later) — nothing above it knows the technique.
 */
export interface SpecRasterizer {
  rasterize(spec: AvatarMeshSpec, size: RasterSize): Promise<Buffer>;
}
export const SPEC_RASTERIZER = Symbol('SPEC_RASTERIZER');

export interface RenderedPreview {
  readonly preview: Buffer;
  readonly thumbnail: Buffer;
}

/**
 * Produces the standard preview deliverables (full preview + thumbnail) from a
 * mesh spec. The `previews/` layer owns *which* rasters we ship and at what
 * sizes; it delegates the actual pixels to a {@link SpecRasterizer}.
 */
export interface PreviewRenderer {
  render(spec: AvatarMeshSpec, options: AvatarGenerationOptions): Promise<RenderedPreview>;
}
export const PREVIEW_RENDERER = Symbol('PREVIEW_RENDERER');

/** A stable handle to a generated avatar version (the module's `TwinReference`). */
export interface AvatarReference {
  readonly avatarId: string;
  readonly twinId: string | null;
  readonly version: number;
}

/** Client-facing immutable avatar version + signed asset URLs. */
export interface AvatarVersionView {
  readonly id: string;
  readonly twinId: string | null;
  readonly version: number;
  readonly status: 'ready';
  readonly format: string;
  readonly meshUrl: string | null;
  readonly previewUrl: string | null;
  readonly thumbnailUrl: string | null;
  readonly provenance: Record<string, unknown>;
  readonly createdAt: string;
  readonly reference: AvatarReference;
}

/** Expected failure when the canonical inputs are missing/malformed (never a 500). */
export class InvalidCanonicalInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidCanonicalInputError';
  }
}
