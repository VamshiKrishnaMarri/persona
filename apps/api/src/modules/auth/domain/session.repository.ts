import type { CreateSessionInput, Session } from './session.entity';

/** Persistence port for {@link Session} (ADR 0006). Reads exclude soft-deleted rows. */
export interface SessionRepository {
  create(input: CreateSessionInput): Promise<Session>;
  /** Look up a session by its refresh-token hash (validity is checked by the caller). */
  findByRefreshHash(refreshTokenHash: string): Promise<Session | null>;
  /** Revoke a session (sets `revokedAt`); idempotent. */
  revoke(id: string): Promise<void>;
}

/** DI token for {@link SessionRepository}. */
export const SESSION_REPOSITORY = Symbol('SESSION_REPOSITORY');
