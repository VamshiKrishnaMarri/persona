import sharp from 'sharp';
import { InMemoryStorage } from '../../../../infra/storage/in-memory-storage';
import { InMemoryWardrobeImageRepository } from '../../../media/infra/in-memory-wardrobe-image.repository';
import { MediaService } from '../../../media/media.service';
import { GarmentCropper } from './garment-cropper';

/** A solid-colour JPEG of the given size, for deterministic crop tests. */
async function jpeg(width: number, height: number): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: 40, g: 40, b: 40 } } })
    .jpeg()
    .toBuffer();
}

describe('GarmentCropper (real sharp)', () => {
  const setup = (): { storage: InMemoryStorage; media: MediaService; cropper: GarmentCropper } => {
    const storage = new InMemoryStorage();
    const media = new MediaService(storage, new InMemoryWardrobeImageRepository());
    return { storage, media, cropper: new GarmentCropper(storage, media) };
  };

  it('crops a normalised box into its own stored, uploaded image', async () => {
    const { storage, media, cropper } = setup();
    await storage.putObject('src.jpg', await jpeg(400, 800), 'image/jpeg');

    const crop = await cropper.crop('u1', 'src.jpg', { x: 0.25, y: 0.5, width: 0.5, height: 0.25 });
    if (crop === null) throw new Error('expected a crop');
    expect(crop.status).toBe('uploaded');
    expect(crop.contentType).toBe('image/jpeg');

    // The stored crop is a real image of ~ (0.5*400) x (0.25*800) = 200 x 200.
    const bytes = await storage.getObject(crop.storageKey);
    if (bytes === null) throw new Error('expected crop bytes');
    const meta = await sharp(bytes).metadata();
    expect(meta.width).toBe(200);
    expect(meta.height).toBe(200);

    // It is a Media-owned image the user can fetch back.
    const readback = await media.getImage('u1', crop.id);
    expect(readback.width).toBe(200);
  });

  it('clamps a box that spills past the edge instead of failing', async () => {
    const { storage, cropper } = setup();
    await storage.putObject('src.jpg', await jpeg(300, 300), 'image/jpeg');
    // width would run off the right edge; cropper must trim it in-frame.
    const crop = await cropper.crop('u1', 'src.jpg', { x: 0.9, y: 0.1, width: 0.5, height: 0.5 });
    if (crop === null) throw new Error('expected a crop');
    const bytes = await storage.getObject(crop.storageKey);
    if (bytes === null) throw new Error('expected crop bytes');
    const meta = await sharp(bytes).metadata();
    expect(meta.width).toBeLessThanOrEqual(30 + 1); // ~ (1-0.9)*300
  });

  it('returns null when the source bytes are missing', async () => {
    const { cropper } = setup();
    const crop = await cropper.crop('u1', 'missing.jpg', { x: 0, y: 0, width: 0.5, height: 0.5 });
    expect(crop).toBeNull();
  });
});
