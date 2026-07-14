import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ConflictError, UnauthenticatedError } from '@persona/shared';
import type { ServerEnv } from '@persona/config';
import {
  InMemoryConsentRepository,
  InMemoryProfileRepository,
  InMemoryUserRepository,
} from '../users/infra/in-memory.repositories';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { FakePasswordHasher } from './infra/fake-password-hasher';
import { InMemorySessionRepository } from './infra/in-memory-session.repository';
import { TokenService } from './token/token.service';

/** Minimal ConfigService stub returning the auth-relevant values. */
function makeConfig(): ConfigService<ServerEnv, true> {
  const values: Partial<Record<keyof ServerEnv, unknown>> = {
    JWT_ACCESS_TTL: '15m',
    JWT_REFRESH_TTL_DAYS: 30,
  };
  return { get: (key: keyof ServerEnv) => values[key] } as unknown as ConfigService<
    ServerEnv,
    true
  >;
}

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    const users = new UsersService(
      new InMemoryUserRepository(),
      new InMemoryProfileRepository(),
      new InMemoryConsentRepository(),
    );
    const tokens = new TokenService(
      new JwtService({
        secret: 'test-secret-at-least-32-characters-long!!',
        signOptions: { expiresIn: '15m' },
      }),
    );
    service = new AuthService(
      users,
      tokens,
      makeConfig(),
      new FakePasswordHasher(),
      new InMemorySessionRepository(),
    );
  });

  it('registers a user and issues access + refresh tokens', async () => {
    const result = await service.register({ email: 'a@example.com', password: 'password123' });

    expect(result.userId).toBeTruthy();
    expect(result.accessToken).toBeTruthy();
    expect(result.refreshToken).toBeTruthy();
    expect(result.tokenType).toBe('Bearer');
  });

  it('rejects a duplicate email', async () => {
    await service.register({ email: 'dup@example.com', password: 'password123' });
    await expect(
      service.register({ email: 'dup@example.com', password: 'password123' }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('logs in with the correct password, matching email case-insensitively', async () => {
    await service.register({ email: 'user@example.com', password: 'password123' });
    const result = await service.login({ email: 'USER@example.com', password: 'password123' });
    expect(result.accessToken).toBeTruthy();
  });

  it('rejects a wrong password with UnauthenticatedError', async () => {
    await service.register({ email: 'u2@example.com', password: 'password123' });
    await expect(
      service.login({ email: 'u2@example.com', password: 'wrong-password' }),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it('rotates on refresh: the old refresh token is invalidated, a new one works', async () => {
    const first = await service.register({ email: 'rot@example.com', password: 'password123' });

    const refreshed = await service.refresh(first.refreshToken);
    expect(refreshed.refreshToken).not.toBe(first.refreshToken);

    await expect(service.refresh(first.refreshToken)).rejects.toBeInstanceOf(UnauthenticatedError);
    // The rotated token is itself usable.
    await expect(service.refresh(refreshed.refreshToken)).resolves.toHaveProperty('accessToken');
  });

  it('logout revokes the session so its refresh token can no longer be used', async () => {
    const result = await service.register({ email: 'out@example.com', password: 'password123' });
    await service.logout(result.refreshToken);
    await expect(service.refresh(result.refreshToken)).rejects.toBeInstanceOf(UnauthenticatedError);
  });
});
