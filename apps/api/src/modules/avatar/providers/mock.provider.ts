import { Injectable } from '@nestjs/common';
import sharp from 'sharp';
import type {
  AvatarGenerationRequest,
  AvatarGenerationResult,
  AvatarProvider,
} from './avatar-provider.interface';

export const MOCK_AVATAR_VERSION = 'mock-avatar@1';

/**
 * Deterministic, offline {@link AvatarProvider}. Produces a REAL, valid GLB (a
 * body-proportioned box scaled to the requested height) plus a preview PNG — no
 * external API, no credentials. It lets the full pipeline (validate →
 * preprocess → reconstruct → optimize → store) run end-to-end, be tested, and be
 * demoed offline. Real backends (Hunyuan3D/InstantMesh) drop in behind the same
 * interface; nothing downstream can tell which provider produced the mesh.
 */
@Injectable()
export class MockAvatarProvider implements AvatarProvider {
  readonly name = 'mock';

  async generateAvatar(input: AvatarGenerationRequest): Promise<AvatarGenerationResult> {
    // Single-photo generation: height is optional; fall back to an average build.
    const heightCm = input.heightCm ?? 170;
    const heightM = Math.min(2.2, Math.max(1.2, heightCm / 100));
    const meshGlb = buildBoxGlb(heightM);
    const previewPng = await buildPreviewPng(input.heightCm, input.weightKg);
    return {
      meshGlb,
      previewPng,
      format: 'glb',
      metadata: {
        provider: this.name,
        version: MOCK_AVATAR_VERSION,
        heightCm,
        views: input.sideImage !== undefined ? 2 : 1,
        note: 'Placeholder mesh generated offline; swap AVATAR_PROVIDER for a real reconstruction backend.',
      },
    };
  }
}

/**
 * Build a minimal, valid binary glTF (GLB): a closed box `height` metres tall,
 * ~0.5m wide, ~0.25m deep — a stand-in body volume. Hand-packed (no deps) so it
 * renders in any glTF viewer (model-viewer, three.js, Babylon).
 */
function buildBoxGlb(height: number): Buffer {
  const hx = 0.25;
  const hy = height / 2;
  const hz = 0.13;
  // 8 corners
  const positions = new Float32Array([
    -hx,
    -hy,
    -hz,
    hx,
    -hy,
    -hz,
    hx,
    hy,
    -hz,
    -hx,
    hy,
    -hz,
    -hx,
    -hy,
    hz,
    hx,
    -hy,
    hz,
    hx,
    hy,
    hz,
    -hx,
    hy,
    hz,
  ]);
  // 12 triangles (36 indices)
  const indices = new Uint16Array([
    0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 3, 7, 0, 7, 4, 1, 5, 6, 1, 6, 2, 3, 2, 6, 3, 6, 7, 0, 4,
    5, 0, 5, 1,
  ]);

  const posBytes = Buffer.from(positions.buffer, positions.byteOffset, positions.byteLength);
  const idxBytes = Buffer.from(indices.buffer, indices.byteOffset, indices.byteLength);
  const bin = Buffer.concat([posBytes, idxBytes]);

  const gltf = {
    asset: { version: '2.0', generator: 'persona-mock-avatar' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posBytes.length, target: 34962 },
      { buffer: 0, byteOffset: posBytes.length, byteLength: idxBytes.length, target: 34963 },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 8,
        type: 'VEC3',
        min: [-hx, -hy, -hz],
        max: [hx, hy, hz],
      },
      { bufferView: 1, componentType: 5123, count: indices.length, type: 'SCALAR' },
    ],
  };

  return packGlb(JSON.stringify(gltf), bin);
}

/** Pack a glTF JSON string + binary buffer into the GLB container format. */
function packGlb(json: string, bin: Buffer): Buffer {
  const pad = (buf: Buffer, fill: number): Buffer => {
    const rem = buf.length % 4;
    return rem === 0 ? buf : Buffer.concat([buf, Buffer.alloc(4 - rem, fill)]);
  };
  const jsonChunk = pad(Buffer.from(json, 'utf8'), 0x20); // pad with spaces
  const binChunk = pad(bin, 0x00);

  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4); // version
  const total = 12 + 8 + jsonChunk.length + 8 + binChunk.length;
  header.writeUInt32LE(total, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonChunk.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binChunk.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

  return Buffer.concat([header, jsonHeader, jsonChunk, binHeader, binChunk]);
}

/** A premium preview PNG: dark ground, a gold body silhouette, optional caption. */
async function buildPreviewPng(heightCm?: number, weightKg?: number): Promise<Buffer> {
  const caption =
    heightCm !== undefined
      ? `${String(Math.round(heightCm))} cm${weightKg !== undefined ? ` · ${String(Math.round(weightKg))} kg` : ''}`
      : 'Your digital twin';
  const svg = `
  <svg width="640" height="800" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#1C1A18"/><stop offset="1" stop-color="#0B0B0D"/>
      </linearGradient>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#E8CC8E"/><stop offset="1" stop-color="#A8763E"/>
      </linearGradient>
    </defs>
    <rect width="640" height="800" fill="url(#bg)"/>
    <g fill="url(#g)" opacity="0.92" transform="translate(320,150)">
      <circle cx="0" cy="0" r="52"/>
      <rect x="-70" y="70" width="140" height="230" rx="60"/>
      <rect x="-64" y="290" width="52" height="300" rx="26"/>
      <rect x="12" y="290" width="52" height="300" rx="26"/>
    </g>
    <text x="320" y="700" text-anchor="middle" fill="#F5F3EE" font-family="sans-serif" font-size="30" font-weight="600">Your Avatar</text>
    <text x="320" y="740" text-anchor="middle" fill="#A7A39B" font-family="sans-serif" font-size="20">${caption}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
