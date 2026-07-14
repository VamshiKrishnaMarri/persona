import { NotFoundError } from '@persona/shared';
import {
  InMemoryConsentRepository,
  InMemoryProfileRepository,
  InMemoryUserRepository,
} from './infra/in-memory.repositories';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let users: InMemoryUserRepository;
  let profiles: InMemoryProfileRepository;
  let consents: InMemoryConsentRepository;
  let service: UsersService;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    profiles = new InMemoryProfileRepository();
    consents = new InMemoryConsentRepository();
    service = new UsersService(users, profiles, consents);
  });

  it('creates a user and reads it back by id', async () => {
    const created = await service.createUser({ email: 'a@example.com', passwordHash: 'h' });

    expect(created.email).toBe('a@example.com');
    expect(created.status).toBe('active');
    await expect(service.getById(created.id)).resolves.toMatchObject({ id: created.id });
  });

  it('throws NotFoundError for an unknown user', async () => {
    await expect(service.getById('does-not-exist')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('completes onboarding: upserts the profile and records onboarding consents', async () => {
    const user = await service.createUser({ email: 'c@example.com', passwordHash: 'h' });

    const result = await service.completeOnboarding(user.id, {
      profile: { displayName: 'Cee', timezone: 'Europe/London' },
      consents: [
        { scope: 'camera', granted: true },
        { scope: 'analytics', granted: false },
      ],
    });

    expect(result.profile.displayName).toBe('Cee');
    expect(result.profile.timezone).toBe('Europe/London');
    expect(result.consents).toHaveLength(2);

    const current = await service.listConsents(user.id);
    expect(current.find((c) => c.scope === 'camera')?.granted).toBe(true);
    expect(current.find((c) => c.scope === 'analytics')?.granted).toBe(false);
  });

  it('keeps only the latest decision per consent scope', async () => {
    const user = await service.createUser({ email: 'e@example.com', passwordHash: 'h' });

    await service.recordConsent(user.id, { scope: 'location', granted: true, source: 'settings' });
    await service.recordConsent(user.id, { scope: 'location', granted: false, source: 'settings' });

    const current = await service.listConsents(user.id);
    const location = current.filter((c) => c.scope === 'location');
    expect(location).toHaveLength(1);
    expect(location[0]?.granted).toBe(false);
  });
});
