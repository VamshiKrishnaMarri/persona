import { Injectable } from '@nestjs/common';
import type { AssetExporter, AvatarMeshSpec, ExportedAsset } from '../interfaces/avatar.interfaces';

/**
 * GLB {@link AssetExporter}. Hand-packs a valid binary glTF box sized to the
 * mesh spec (renders in any glTF viewer). Pure export — no model, no
 * reconstruction. Future USDZ/FBX exporters implement the same interface and are
 * bound by configuration; nothing else changes.
 */
@Injectable()
export class GlbExporter implements AssetExporter {
  readonly format = 'glb';

  async export(spec: AvatarMeshSpec): Promise<ExportedAsset> {
    const bytes = buildBoxGlb(spec.widthM / 2, spec.heightM / 2, spec.depthM / 2);
    return { bytes, format: 'glb', contentType: 'model/gltf-binary' };
  }
}

/** A closed box (2·hx × 2·hy × 2·hz) as a minimal valid GLB. */
function buildBoxGlb(hx: number, hy: number, hz: number): Buffer {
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
  const indices = new Uint16Array([
    0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 3, 7, 0, 7, 4, 1, 5, 6, 1, 6, 2, 3, 2, 6, 3, 6, 7, 0, 4,
    5, 0, 5, 1,
  ]);
  const posBytes = Buffer.from(positions.buffer, positions.byteOffset, positions.byteLength);
  const idxBytes = Buffer.from(indices.buffer, indices.byteOffset, indices.byteLength);
  const bin = Buffer.concat([posBytes, idxBytes]);

  const gltf = {
    asset: { version: '2.0', generator: 'persona-avatar-glb-exporter' },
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

function packGlb(json: string, bin: Buffer): Buffer {
  const pad = (buf: Buffer, fill: number): Buffer => {
    const rem = buf.length % 4;
    return rem === 0 ? buf : Buffer.concat([buf, Buffer.alloc(4 - rem, fill)]);
  };
  const jsonChunk = pad(Buffer.from(json, 'utf8'), 0x20);
  const binChunk = pad(bin, 0x00);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonChunk.length + 8 + binChunk.length, 8);
  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonChunk.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4);
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binChunk.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, jsonHeader, jsonChunk, binHeader, binChunk]);
}
