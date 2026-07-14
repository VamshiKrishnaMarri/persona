import type { CreateUserInput, User, UserWithCredentials } from './user.entity';

/**
 * Persistence port for {@link User}. Expressed purely in domain terms — no
 * Prisma types leak through (ADR 0006). Implemented by a Prisma adapter in
 * production and an in-memory fake in tests. All reads exclude soft-deleted rows.
 */
export interface UserRepository {
  /** Create an account; throws `ConflictError` if the email already exists. */
  create(input: CreateUserInput): Promise<User>;
  findById(id: string): Promise<User | null>;
  /** Find by email including the credential hash (Auth-only). */
  findByEmailWithCredentials(email: string): Promise<UserWithCredentials | null>;
  existsByEmail(email: string): Promise<boolean>;
}

/** DI token for {@link UserRepository}. */
export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
