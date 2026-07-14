/**
 * Password hashing boundary (docs/0010-security.md — "modern KDF"). Callers
 * depend on this port, not on a specific algorithm, so the KDF is replaceable
 * ("everything replaceable" — docs/0001-foundation.md). Argon2id in production;
 * a trivial fake in tests.
 */
export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(hash: string, plain: string): Promise<boolean>;
}

/** DI token for {@link PasswordHasher}. */
export const PASSWORD_HASHER = Symbol('PASSWORD_HASHER');
