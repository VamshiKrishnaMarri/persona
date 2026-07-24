import { NotFoundError, ValidationError } from '@persona/shared';
import { InMemoryStorage } from '../../infra/storage/in-memory-storage';
import { InMemoryWardrobeImageRepository } from '../media/infra/in-memory-wardrobe-image.repository';
import { InMemoryWardrobeItemRepository } from './infra/in-memory-wardrobe-item.repository';
import { WardrobeService } from './wardrobe.service';

describe('WardrobeService', () => {
  let items: InMemoryWardrobeItemRepository;
  let images: InMemoryWardrobeImageRepository;
  let service: WardrobeService;
  const USER = 'user-1';

  beforeEach(() => {
    items = new InMemoryWardrobeItemRepository();
    images = new InMemoryWardrobeImageRepository();
    service = new WardrobeService(items, images, new InMemoryStorage());
  });

  let imageSeq = 0;
  const uploadedImage = async (userId = USER) => {
    imageSeq += 1;
    const img = await images.create({
      userId,
      storageKey: `k/${userId}/${imageSeq}.jpg`,
      contentType: 'image/jpeg',
    });
    await images.markUploaded(img.id, userId, {});
    return img;
  };

  it('creates an item with sensible defaults', async () => {
    const item = await service.create(USER, { category: 'top' });

    expect(item.category).toBe('top');
    expect(item.status).toBe('active');
    expect(item.isFavorite).toBe(false);
    expect(item.provenance).toBe('owned');
    expect(item.wearCount).toBe(0);
    expect(item.colors).toEqual([]);
    expect(item.seasons).toEqual([]);
    expect(item.aiMetadata).toBeNull();
  });

  it('persists supplied attributes', async () => {
    const item = await service.create(USER, {
      category: 'bottom',
      name: 'Chinos',
      brand: 'Acme',
      primaryColorFamily: 'beige',
      colors: [{ family: 'beige', isPrimary: true }],
      materials: [{ name: 'cotton', percentage: 98 }],
      seasons: ['spring', 'fall'],
      occasions: ['work'],
      isFavorite: true,
      provenance: 'gifted',
    });

    expect(item.name).toBe('Chinos');
    expect(item.colors).toEqual([{ family: 'beige', isPrimary: true }]);
    expect(item.seasons).toEqual(['spring', 'fall']);
    expect(item.isFavorite).toBe(true);
    expect(item.provenance).toBe('gifted');
  });

  it('gets an item with an empty image list, and 404s for others', async () => {
    const item = await service.create(USER, { category: 'top' });

    const detail = await service.getById(USER, item.id);
    expect(detail.id).toBe(item.id);
    expect(detail.images).toEqual([]);

    await expect(service.getById('user-2', item.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('lists with filters, defaults to active, and paginates', async () => {
    await service.create(USER, { category: 'top' });
    const bottom = await service.create(USER, { category: 'bottom', isFavorite: true });
    const archived = await service.create(USER, { category: 'top' });
    await service.update(USER, archived.id, { status: 'archived' });

    const all = await service.list(USER, {});
    expect(all.total).toBe(2); // archived hidden by default
    expect(all.limit).toBe(50);

    const tops = await service.list(USER, { category: 'top' });
    expect(tops.total).toBe(1);

    const favs = await service.list(USER, { isFavorite: true });
    expect(favs.items).toHaveLength(1);
    expect(favs.items[0]?.id).toBe(bottom.id);

    const archivedList = await service.list(USER, { status: 'archived' });
    expect(archivedList.total).toBe(1);

    const paged = await service.list(USER, { limit: 1, offset: 0 });
    expect(paged.items).toHaveLength(1);
    expect(paged.total).toBe(2);
  });

  it('updates fields and archives; 404s for another user', async () => {
    const item = await service.create(USER, { category: 'top', name: 'Tee' });

    const updated = await service.update(USER, item.id, { name: 'Better Tee', status: 'archived' });
    expect(updated.name).toBe('Better Tee');
    expect(updated.status).toBe('archived');

    await expect(service.update('user-2', item.id, { name: 'hijack' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('soft-deletes: the item disappears from get and list', async () => {
    const item = await service.create(USER, { category: 'top' });
    await service.remove(USER, item.id);

    await expect(service.getById(USER, item.id)).rejects.toBeInstanceOf(NotFoundError);
    const list = await service.list(USER, {});
    expect(list.total).toBe(0);
    await expect(service.remove(USER, item.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('links an uploaded image to an item and lists it on the detail', async () => {
    const item = await service.create(USER, { category: 'top' });
    const image = await uploadedImage();

    const detail = await service.linkImage(USER, item.id, image.id);
    expect(detail.images).toHaveLength(1);
    expect(detail.images[0]?.id).toBe(image.id);
    // Uploaded images carry a signed download URL the client can render.
    expect(detail.images[0]?.url).toEqual(expect.any(String));

    const persisted = await images.findByIdForUser(image.id, USER);
    expect(persisted?.wardrobeItemId).toBe(item.id);
  });

  it('orders linked images by position, and the list thumbnail follows suit', async () => {
    const item = await service.create(USER, { category: 'top' });
    const back = await uploadedImage();
    const front = await uploadedImage();

    // Link out of display order: back first (position 1), then front (position 0).
    await service.linkImage(USER, item.id, back.id, 1);
    await service.linkImage(USER, item.id, front.id, 0);

    const detail = await service.getById(USER, item.id);
    expect(detail.images.map((i) => i.id)).toEqual([front.id, back.id]);
    expect(detail.images[0]?.position).toBe(0);

    // The collection thumbnail uses the position-0 (front) image, not upload order.
    const list = await service.list(USER, {});
    const listed = list.items.find((i) => i.id === item.id);
    expect(listed?.imageUrl).toBe(detail.images[0]?.url);
  });

  it('rejects linking an image that has not been uploaded', async () => {
    const item = await service.create(USER, { category: 'top' });
    const pending = await images.create({
      userId: USER,
      storageKey: 'k/p.jpg',
      contentType: 'image/jpeg',
    });

    await expect(service.linkImage(USER, item.id, pending.id)).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it('404s linking a missing item or image', async () => {
    const item = await service.create(USER, { category: 'top' });
    const image = await uploadedImage();

    await expect(service.linkImage(USER, 'missing-item', image.id)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(service.linkImage(USER, item.id, 'missing-image')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('unlinks an image from an item', async () => {
    const item = await service.create(USER, { category: 'top' });
    const image = await uploadedImage();
    await service.linkImage(USER, item.id, image.id);

    await service.unlinkImage(USER, item.id, image.id);

    const detail = await service.getById(USER, item.id);
    expect(detail.images).toEqual([]);
    const persisted = await images.findByIdForUser(image.id, USER);
    expect(persisted?.wardrobeItemId).toBeNull();
  });
});
