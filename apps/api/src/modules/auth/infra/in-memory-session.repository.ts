import { randomUUID } from 'node:crypto';
import type { CreateSessionInput, Session } from '../domain/session.entity';
import type { SessionRepository } from '../domain/session.repository';

/** In-memory {@link SessionRepository} for unit tests. */
export class InMemorySessionRepository implements SessionRepository {
  private readonly rows = new Map<string, Session & { refreshTokenHash: string }>();

  async create(input: CreateSessionInput): Promise<Session> {
    const row = {
      id: randomUUID(),
      userId: input.userId,
      refreshTokenHash: input.refreshTokenHash,
      expiresAt: input.expiresAt,
      revokedAt: null,
      createdAt: new Date(),
    };
    this.rows.set(row.id, row);
    return toSession(row);
  }

  async findByRefreshHash(refreshTokenHash: string): Promise<Session | null> {
    for (const row of this.rows.values()) {
      if (row.refreshTokenHash === refreshTokenHash) return toSession(row);
    }
    return null;
  }

  async revoke(id: string): Promise<void> {
    const row = this.rows.get(id);
    if (row !== undefined && row.revokedAt === null) {
      this.rows.set(id, { ...row, revokedAt: new Date() });
    }
  }
}

function toSession(row: Session & { refreshTokenHash: string }): Session {
  return {
    id: row.id,
    userId: row.userId,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    createdAt: row.createdAt,
  };
}
