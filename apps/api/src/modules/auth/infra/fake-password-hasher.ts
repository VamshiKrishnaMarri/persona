import type { PasswordHasher } from '../domain/password-hasher';

/**
 * Deterministic {@link PasswordHasher} for unit tests — fast and dependency-free.
 * NOT for production: the "hash" is trivially reversible.
 */
export class FakePasswordHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    return `hashed:${plain}`;
  }

  async verify(hashValue: string, plain: string): Promise<boolean> {
    return hashValue === `hashed:${plain}`;
  }
}
