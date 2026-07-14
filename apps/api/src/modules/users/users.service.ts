import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '@persona/shared';
import type { ConsentScope } from './domain/consent.entity';
import type { Consent, RecordConsentInput } from './domain/consent.entity';
import { CONSENT_REPOSITORY } from './domain/consent.repository';
import type { ConsentRepository } from './domain/consent.repository';
import type { Profile, UpsertProfileInput } from './domain/profile.entity';
import { PROFILE_REPOSITORY } from './domain/profile.repository';
import type { ProfileRepository } from './domain/profile.repository';
import type { CreateUserInput, User, UserWithCredentials } from './domain/user.entity';
import { USER_REPOSITORY } from './domain/user.repository';
import type { UserRepository } from './domain/user.repository';

/** Onboarding: an initial profile plus the consents granted during setup. */
export interface OnboardingInput {
  readonly profile: UpsertProfileInput;
  readonly consents: readonly { readonly scope: ConsentScope; readonly granted: boolean }[];
}

/**
 * Owns the User, Profile and Consent domain. Depends only on repository ports
 * (ADR 0006) — framework- and ORM-independent, unit-testable with fakes. Also
 * exposes the narrow account operations the Auth module needs (in-process port,
 * docs/0006-backend.md) so Auth never touches the users tables directly.
 */
@Injectable()
export class UsersService {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PROFILE_REPOSITORY) private readonly profiles: ProfileRepository,
    @Inject(CONSENT_REPOSITORY) private readonly consents: ConsentRepository,
  ) {}

  // ── Account (consumed by Auth) ──────────────────────────────────────────────

  createUser(input: CreateUserInput): Promise<User> {
    return this.users.create(input);
  }

  findByEmailWithCredentials(email: string): Promise<UserWithCredentials | null> {
    return this.users.findByEmailWithCredentials(email);
  }

  async getById(id: string): Promise<User> {
    const user = await this.users.findById(id);
    if (user === null) {
      throw new NotFoundError('User not found');
    }
    return user;
  }

  // ── Profile ─────────────────────────────────────────────────────────────────

  getProfile(userId: string): Promise<Profile | null> {
    return this.profiles.findByUserId(userId);
  }

  updateProfile(userId: string, input: UpsertProfileInput): Promise<Profile> {
    return this.profiles.upsert(userId, input);
  }

  // ── Onboarding & consent ─────────────────────────────────────────────────────

  async completeOnboarding(
    userId: string,
    input: OnboardingInput,
  ): Promise<{ profile: Profile; consents: Consent[] }> {
    const profile = await this.profiles.upsert(userId, input.profile);
    const consents: Consent[] = [];
    for (const decision of input.consents) {
      const recorded = await this.consents.record(userId, {
        scope: decision.scope,
        granted: decision.granted,
        source: 'onboarding',
      });
      consents.push(recorded);
    }
    return { profile, consents };
  }

  listConsents(userId: string): Promise<Consent[]> {
    return this.consents.listCurrent(userId);
  }

  recordConsent(userId: string, input: RecordConsentInput): Promise<Consent> {
    return this.consents.record(userId, input);
  }
}
