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

  it('marks an upload complete, recording the authoritative size + dimensions', async () => {
    const ticket = await service.createUpload('user-1', 'image/png');
    storage.simulateUpload(ticket.storageKey, { contentLength: 4096 });

    const done = await service.completeUpload('user-1', ticket.imageId, {
      sizeBytes: 999, // advisory; ignored in favour of storage
      width: 800,
      height: 600,
    });

    expect(done.status).toBe('uploaded');
    expect(done.sizeBytes).toBe(4096); // read back from storage, not the client
    expect(done.width).toBe(800);
    expect(done.height).toBe(600);
  });

  it('rejects completion when the bytes never landed in storage', async () => {
    const ticket = await service.createUpload('user-1', 'image/png');
    // no simulateUpload → the object is absent
    await expect(service.completeUpload('user-1', ticket.imageId, {})).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it('rejects an oversized upload and deletes the object', async () => {
    const ticket = await service.createUpload('user-1', 'image/png');
    storage.simulateUpload(ticket.storageKey, { contentLength: 16 * 1024 * 1024 });

    await expect(service.completeUpload('user-1', ticket.imageId, {})).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(storage.deleted.has(ticket.storageKey)).toBe(true);
  });

  it('rejects a content-type mismatch and deletes the object', async () => {
    const ticket = await service.createUpload('user-1', 'image/png');
    storage.simulateUpload(ticket.storageKey, { contentType: 'image/gif' });

    await expect(service.completeUpload('user-1', ticket.imageId, {})).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(storage.deleted.has(ticket.storageKey)).toBe(true);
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
