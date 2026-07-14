import { randomUUID } from 'node:crypto';
import { ConflictError } from '@persona/shared';
import type { CreateUserInput, User, UserWithCredentials } from '../domain/user.entity';
import type { UserRepository } from '../domain/user.repository';
import type { Profile, UpsertProfileInput } from '../domain/profile.entity';
import type { ProfileRepository } from '../domain/profile.repository';
import type { Consent, RecordConsentInput } from '../domain/consent.entity';
import type { ConsentRepository } from '../domain/consent.repository';

/** In-memory {@link UserRepository} for unit tests. */
export class InMemoryUserRepository implements UserRepository {
  private readonly rows = new Map<string, UserWithCredentials>();

  async create(input: CreateUserInput): Promise<User> {
    if (await this.existsByEmail(input.email)) {
      throw new ConflictError('Email already registered');
    }
    const now = new Date();
    const row: UserWithCredentials = {
      id: randomUUID(),
      email: input.email,
      passwordHash: input.passwordHash,
      authProviderId: input.authProviderId ?? null,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    this.rows.set(row.id, row);
    return stripCredentials(row);
  }

  async findById(id: string): Promise<User | null> {
    const row = this.rows.get(id);
    return row === undefined ? null : stripCredentials(row);
  }

  async findByEmailWithCredentials(email: string): Promise<UserWithCredentials | null> {
    for (const row of this.rows.values()) {
      if (row.email === email) return row;
    }
    return null;
  }

  async existsByEmail(email: string): Promise<boolean> {
    for (const row of this.rows.values()) {
      if (row.email === email) return true;
    }
    return false;
  }
}

/** In-memory {@link ProfileRepository} for unit tests. */
export class InMemoryProfileRepository implements ProfileRepository {
  private readonly rows = new Map<string, Profile>();

  async findByUserId(userId: string): Promise<Profile | null> {
    return this.rows.get(userId) ?? null;
  }

  async upsert(userId: string, input: UpsertProfileInput): Promise<Profile> {
    const now = new Date();
    const existing = this.rows.get(userId);
    const next: Profile = {
      id: existing?.id ?? randomUUID(),
      userId,
      displayName: input.displayName ?? existing?.displayName ?? null,
      locale: input.locale ?? existing?.locale ?? 'en',
      timezone: input.timezone ?? existing?.timezone ?? 'UTC',
      preferences: input.preferences ?? existing?.preferences ?? {},
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.rows.set(userId, next);
    return next;
  }
}

/** In-memory {@link ConsentRepository} for unit tests. */
export class InMemoryConsentRepository implements ConsentRepository {
  private readonly rows: Consent[] = [];

  async record(userId: string, input: RecordConsentInput): Promise<Consent> {
    const row: Consent = {
      id: randomUUID(),
      userId,
      scope: input.scope,
      granted: input.granted,
      grantedAt: new Date(),
      revokedAt: input.granted ? null : new Date(),
      source: input.source,
    };
    this.rows.push(row);
    return row;
  }

  async listCurrent(userId: string): Promise<Consent[]> {
    const seen = new Set<string>();
    const current: Consent[] = [];
    for (let i = this.rows.length - 1; i >= 0; i -= 1) {
      const row = this.rows[i];
      if (row !== undefined && row.userId === userId && !seen.has(row.scope)) {
        seen.add(row.scope);
        current.push(row);
      }
    }
    return current;
  }
}

function stripCredentials(row: UserWithCredentials): User {
  const { passwordHash: _passwordHash, ...user } = row;
  return user;
}
