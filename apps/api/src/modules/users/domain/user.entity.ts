/** Account lifecycle state (mirrors the Prisma `UserStatus` enum values). */
export type UserStatus = 'active' | 'suspended' | 'deleted';

/** The account holder, as the domain sees it (no credentials). */
export interface User {
  readonly id: string;
  readonly email: string;
  readonly status: UserStatus;
  readonly authProviderId: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * A {@link User} plus its credential hash. Only the Auth module consumes this
 * (to verify a password); it never leaves the server.
 */
export interface UserWithCredentials extends User {
  readonly passwordHash: string | null;
}

/** Input to create an account. `passwordHash` is null for third-party identities. */
export interface CreateUserInput {
  readonly email: string;
  readonly passwordHash: string | null;
  readonly authProviderId?: string | null;
}
