import { Injectable } from '@nestjs/common';
import type { Prisma, Profile as PrismaProfile } from '@prisma/client';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import type { Profile, UpsertProfileInput } from '../domain/profile.entity';
import type { ProfileRepository } from '../domain/profile.repository';

/** Prisma-backed {@link ProfileRepository}. */
@Injectable()
export class PrismaProfileRepository implements ProfileRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByUserId(userId: string): Promise<Profile | null> {
    const row = await this.prisma.profile.findFirst({ where: { userId, deletedAt: null } });
    return row === null ? null : toProfile(row);
  }

  async upsert(userId: string, input: UpsertProfileInput): Promise<Profile> {
    const row = await this.prisma.profile.upsert({
      where: { userId },
      create: {
        userId,
        displayName: input.displayName ?? null,
        locale: input.locale ?? 'en',
        timezone: input.timezone ?? 'UTC',
        preferences: (input.preferences ?? {}) as Prisma.InputJsonValue,
      },
      update: {
        ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
        ...(input.locale !== undefined ? { locale: input.locale } : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
        ...(input.preferences !== undefined
          ? { preferences: input.preferences as Prisma.InputJsonValue }
          : {}),
      },
    });
    return toProfile(row);
  }
}

function toProfile(row: PrismaProfile): Profile {
  return {
    id: row.id,
    userId: row.userId,
    displayName: row.displayName,
    locale: row.locale,
    timezone: row.timezone,
    preferences: (row.preferences ?? {}) as Record<string, unknown>,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
