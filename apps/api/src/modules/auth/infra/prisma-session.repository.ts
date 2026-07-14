import { Injectable } from '@nestjs/common';
import type { Session as PrismaSession } from '@prisma/client';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import type { CreateSessionInput, Session } from '../domain/session.entity';
import type { SessionRepository } from '../domain/session.repository';

/** Prisma-backed {@link SessionRepository}. */
@Injectable()
export class PrismaSessionRepository implements SessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateSessionInput): Promise<Session> {
    const row = await this.prisma.session.create({
      data: {
        userId: input.userId,
        refreshTokenHash: input.refreshTokenHash,
        expiresAt: input.expiresAt,
        userAgent: input.userAgent ?? null,
        ip: input.ip ?? null,
      },
    });
    return toSession(row);
  }

  async findByRefreshHash(refreshTokenHash: string): Promise<Session | null> {
    const row = await this.prisma.session.findFirst({
      where: { refreshTokenHash, deletedAt: null },
    });
    return row === null ? null : toSession(row);
  }

  async revoke(id: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}

function toSession(row: PrismaSession): Session {
  return {
    id: row.id,
    userId: row.userId,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    createdAt: row.createdAt,
  };
}
