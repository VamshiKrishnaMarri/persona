import { Injectable, Logger } from '@nestjs/common';

const GLB_MAGIC = 0x46546c67; // "glTF"

/**
 * Stage 4 — optimisation. Takes the provider's raw GLB and returns a
 * client-ready GLB. Isolated so heavier passes (Draco/meshopt compression, mesh
 * decimation, texture downscaling) drop in without changing callers. Today it
 * validates the container and is a safe pass-through; an invalid GLB is rejected
 * loudly so a corrupt mesh never reaches storage.
 */
@Injectable()
export class AvatarOptimizationService {
  private readonly logger = new Logger(AvatarOptimizationService.name);

  optimize(glb: Buffer): Buffer {
    if (glb.length < 12 || glb.readUInt32LE(0) !== GLB_MAGIC) {
      throw new Error('Reconstruction returned an invalid GLB (bad magic/header).');
    }
    const declared = glb.readUInt32LE(8);
    if (declared !== glb.length) {
      this.logger.warn(`GLB declared length ${String(declared)} != actual ${String(glb.length)}`);
    }
    // Pass-through today; compression/decimation passes plug in here.
    return glb;
  }
}
