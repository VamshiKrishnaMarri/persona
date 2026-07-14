import { Injectable } from '@nestjs/common';
import type { User as PrismaUser } from '@prisma/client';
import { ConflictError } from '@persona/shared';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import type { CreateUserInput, User, UserWithCredentials } from '../domain/user.entity';
import type { UserRepository } from '../domain/user.repository';

/** Prisma-backed {@link UserRepository}. The only Users code that touches the ORM. */
@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateUserInput): Promise<User> {
    try {
      const row = await this.prisma.user.create({
        data: {
          email: input.email,
          passwordHash: input.passwordHash,
          authProviderId: input.authProviderId ?? null,
        },
      });
      return toUser(row);
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictError('Email already registered');
      }
      throw err;
    }
  }

  async findById(id: string): Promise<User | null> {
    const row = await this.prisma.user.findFirst({ where: { id, deletedAt: null } });
    return row === null ? null : toUser(row);
  }

  async findByEmailWithCredentials(email: string): Promise<UserWithCredentials | null> {
    const row = await this.prisma.user.findFirst({ where: { email, deletedAt: null } });
    return row === null ? null : toUserWithCredentials(row);
  }

  async existsByEmail(email: string): Promise<boolean> {
    const count = await this.prisma.user.count({ where: { email, deletedAt: null } });
    return count > 0;
  }
}

function toUser(row: PrismaUser): User {
  return {
    id: row.id,
    email: row.email,
    status: row.status,
    authProviderId: row.authProviderId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toUserWithCredentials(row: PrismaUser): UserWithCredentials {
  return { ...toUser(row), passwordHash: row.passwordHash };
}

/** Prisma unique-constraint violation → domain conflict (docs/0017 §2.3). */
function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 'P2002'
  );
}
