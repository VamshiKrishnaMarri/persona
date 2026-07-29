import { Injectable } from '@nestjs/common';
import sharp from 'sharp';

const MAX_DIM = 1024;

/**
 * Stage 2 — preprocessing. Three isolated steps run in sequence to give the
 * reconstruction provider a clean, consistent input: background removal → body
 * segmentation → pose normalisation. Each is a pure `Buffer → Buffer` transform,
 * so a real matting/segmentation model swaps into a single method without
 * touching the rest of the pipeline. The current implementation does robust,
 * deterministic normalisation (EXIF-orient, neutral flatten, bounded resize).
 */
@Injectable()
export class AvatarPreprocessingService {
  /** Flatten onto a neutral ground (a real alpha-matting model plugs in here). */
  async removeBackground(image: Buffer): Promise<Buffer> {
    return sharp(image, { failOn: 'none' })
      .flatten({ background: { r: 242, g: 242, b: 242 } })
      .toBuffer();
  }

  /** Isolate the body region (a real segmentation model plugs in here). */
  async segmentBody(image: Buffer): Promise<Buffer> {
    // Pass-through today; the contract is fixed so a model can replace it.
    return image;
  }

  /** Normalise orientation + scale so views are comparable. */
  async normalizePose(image: Buffer): Promise<Buffer> {
    return sharp(image, { failOn: 'none' })
      .rotate() // honour EXIF orientation
      .resize({ width: MAX_DIM, height: MAX_DIM, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 90 })
      .toBuffer();
  }

  /** Run all three steps in order; returns the cleaned image bytes. */
  async process(image: Buffer): Promise<Buffer> {
    const noBg = await this.removeBackground(image);
    const body = await this.segmentBody(noBg);
    return this.normalizePose(body);
  }
}
