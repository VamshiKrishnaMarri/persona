import { Injectable } from '@nestjs/common';
import type { CanonicalBody, CanonicalHuman } from '@persona/types';
import type {
  AvatarGenerationOptions,
  AvatarMeshSpec,
  MeshAssembler,
} from '../interfaces/avatar.interfaces';

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/**
 * Default {@link MeshAssembler}. Turns the canonical inputs into a renderable
 * spec by READING their values (height, shoulder width) — it never estimates or
 * modifies human data (that's Human Core's job). A body-proportioned volume is a
 * faithful stand-in until richer body models/clothing/hair plug in behind this
 * same interface.
 */
@Injectable()
export class DefaultMeshAssembler implements MeshAssembler {
  assemble(
    human: CanonicalHuman,
    body: CanonicalBody,
    _options: AvatarGenerationOptions,
  ): AvatarMeshSpec {
    const heightM = clamp(human.heightCm / 100, 1.2, 2.2);
    const shoulderCm =
      human.bodyShape.shoulderWidthCm ??
      (typeof body.shapeParams.shoulderWidth === 'number'
        ? body.shapeParams.shoulderWidth
        : human.heightCm * 0.245);
    const widthM = clamp(shoulderCm / 100, 0.28, 0.6);
    const depthM = clamp(widthM * 0.5, 0.12, 0.35);
    return {
      heightM,
      widthM,
      depthM,
      material: { baseColorHex: '#C9A25E', roughness: 0.6 },
      caption: `${String(Math.round(human.heightCm))} cm`,
      source: { bodyProvider: body.provider, confidence: human.confidence },
    };
  }
}
