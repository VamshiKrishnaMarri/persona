import type { Profile, UpsertProfileInput } from './profile.entity';

/** Persistence port for {@link Profile} (ADR 0006). */
export interface ProfileRepository {
  findByUserId(userId: string): Promise<Profile | null>;
  /** Create or update the (1:1) profile for a user. */
  upsert(userId: string, input: UpsertProfileInput): Promise<Profile>;
}

/** DI token for {@link ProfileRepository}. */
export const PROFILE_REPOSITORY = Symbol('PROFILE_REPOSITORY');
