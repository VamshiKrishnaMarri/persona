import { Injectable } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import type { PasswordHasher } from '../domain/password-hasher';

/**
 * Argon2id implementation of {@link PasswordHasher} (docs/0010-security.md,
 * ADR 0007). Uses the library's OWASP-aligned defaults. Verification never
 * throws — a malformed hash simply fails to match.
 */
@Injectable()
export class Argon2PasswordHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    return hash(plain);
  }

  async verify(hashValue: string, plain: string): Promise<boolean> {
    try {
      return await verify(hashValue, plain);
    } catch {
      return false;
    }
  }
}
