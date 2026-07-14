import { NotFoundError, ValidationError } from '@persona/shared';
import { InMemoryStorage } from '../../infra/storage/in-memory-storage';
import { InMemoryWardrobeImageRepository } from './infra/in-memory-wardrobe-image.repository';
import { MediaService } from './media.service';

describe('MediaService', () => {
  let storage: InMemoryStorage;
  let images: InMemoryWardrobeImageRepository;
  let service: MediaService;

  beforeEach(() => {
    storage = new InMemoryStorage();
    images = new InMemoryWardrobeImageRepository();
    service = new MediaService(storage, images);
  });

  it('creates a pending reference and a per-user signed upload URL', async () => {
    const ticket = await service.createUpload('user-1', 'image/jpeg');

    expect(ticket.storageKey).toMatch(/^wardrobe\/user-1\/[0-9a-f-]+\.jpg$/);
    expect(ticket.uploadUrl).toContain('memory://upload/');
    expect(storage.issued.has(ticket.storageKey)).toBe(true);
  });

  it('rejects an unsupported content type with ValidationError', async () => {
    await expect(service.createUpload('user-1', 'application/pdf')).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it('marks an upload complete and records dimensions', async () => {
    const ticket = await service.createUpload('user-1', 'image/png');
    const done = await service.completeUpload('user-1', ticket.imageId, {
      sizeBytes: 1234,
      width: 800,
      height: 600,
    });

    expect(done.status).toBe('uploaded');
    expect(done.width).toBe(800);
    expect(done.height).toBe(600);
  });

  it("does not let one user complete another user's image", async () => {
    const ticket = await service.createUpload('user-1', 'image/png');
    await expect(service.completeUpload('user-2', ticket.imageId, {})).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('issues a download URL only for an owned image', async () => {
    const ticket = await service.createUpload('user-1', 'image/webp');

    await expect(service.getDownloadUrl('user-1', ticket.imageId)).resolves.toEqual({
      url: `memory://download/${ticket.storageKey}`,
    });
    await expect(service.getDownloadUrl('user-2', ticket.imageId)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
