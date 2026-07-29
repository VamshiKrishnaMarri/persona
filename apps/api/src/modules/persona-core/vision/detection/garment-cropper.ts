import { Inject, Injectable, Logger } from '@nestjs/common';
import sharp from 'sharp';
import type { BoundingBox } from '@persona/types';
import { STORAGE } from '../../../../infra/storage/storage.port';
import type { StoragePort } from '../../../../infra/storage/storage.port';
import { MediaService } from '../../../media/media.service';
import type { WardrobeImage } from '../../../media/domain/wardrobe-image.entity';

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/**
 * Crops a detected garment out of a source image into its own stored image.
 * Reads the source bytes server-side, extracts the (clamped) bounding-box region
 * with sharp, and persists the crop as a derived {@link WardrobeImage}. Each crop
 * becomes an independent garment's wardrobe asset — the source photo never does.
 */
@Injectable()
export class GarmentCropper {
  private readonly logger = new Logger(GarmentCropper.name);

  constructor(
    @Inject(STORAGE) private readonly storage: StoragePort,
    private readonly media: MediaService,
  ) {}

  /**
   * Crop `box` from the image at `sourceKey` and store it for `userId`. Returns
   * null if the source bytes are missing or the region is unusable — the caller
   * skips that detection rather than failing the whole extraction.
   */
  async crop(userId: string, sourceKey: string, box: BoundingBox): Promise<WardrobeImage | null> {
    const bytes = await this.storage.getObject(sourceKey);
    if (bytes === null) {
      this.logger.warn(`crop: source bytes missing for ${sourceKey}`);
      return null;
    }

    try {
      const src = sharp(bytes, { failOn: 'none' }).rotate(); // honour EXIF orientation
      const meta = await src.metadata();
      const width = meta.width ?? 0;
      const height = meta.height ?? 0;
      if (width === 0 || height === 0) return null;

      // Normalised box → integer pixel region, clamped to stay in-frame.
      const left = clamp(Math.round(box.x * width), 0, width - 1);
      const top = clamp(Math.round(box.y * height), 0, height - 1);
      const cropW = clamp(Math.round(box.width * width), 1, width - left);
      const cropH = clamp(Math.round(box.height * height), 1, height - top);

      const cropBytes = await src
        .extract({ left, top, width: cropW, height: cropH })
        .jpeg({ quality: 88 })
        .toBuffer();

      return await this.media.storeDerivedImage(userId, {
        bytes: cropBytes,
        contentType: 'image/jpeg',
        width: cropW,
        height: cropH,
      });
    } catch (err) {
      this.logger.warn(`crop failed for ${sourceKey}: ${(err as Error).message}`);
      return null;
    }
  }
}
