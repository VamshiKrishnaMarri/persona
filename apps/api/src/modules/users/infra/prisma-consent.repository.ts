import { Injectable } from '@nestjs/common';
import type { Consent as PrismaConsent } from '@prisma/client';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import type { Consent, RecordConsentInput } from '../domain/consent.entity';
import type { ConsentRepository } from '../domain/consent.repository';

/** Prisma-backed {@link ConsentRepository}. Append-mostly; latest row per scope wins. */
@Injectable()
export class PrismaConsentRepository implements ConsentRepository {
  constructor(private readonly prisma: PrismaService) {}

  async record(userId: string, input: RecordConsentInput): Promise<Consent> {
    const row = await this.prisma.consent.create({
      data: {
        userId,
        scope: input.scope,
        granted: input.granted,
        source: input.source,
        revokedAt: input.granted ? null : new Date(),
      },
    });
    return toConsent(row);
  }

  async listCurrent(userId: string): Promise<Consent[]> {
    const rows = await this.prisma.consent.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    const seen = new Set<string>();
    const current: Consent[] = [];
    for (const row of rows) {
      if (!seen.has(row.scope)) {
        seen.add(row.scope);
        current.push(toConsent(row));
      }
    }
    return current;
  }
}

function toConsent(row: PrismaConsent): Consent {
  return {
    id: row.id,
    userId: row.userId,
    scope: row.scope,
    granted: row.granted,
    grantedAt: row.grantedAt,
    revokedAt: row.revokedAt,
    source: row.source,
  };
}
