import { Module } from '@nestjs/common';
import { CONSENT_REPOSITORY } from './domain/consent.repository';
import { PROFILE_REPOSITORY } from './domain/profile.repository';
import { USER_REPOSITORY } from './domain/user.repository';
import { PrismaConsentRepository } from './infra/prisma-consent.repository';
import { PrismaProfileRepository } from './infra/prisma-profile.repository';
import { PrismaUserRepository } from './infra/prisma-user.repository';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

/**
 * Users — system of record for User, Profile and Consent (docs/0006-backend.md).
 * Repository ports are bound to their Prisma adapters here (ADR 0006). Exposes
 * UsersService so Auth can manage accounts without touching the users tables.
 */
@Module({
  controllers: [UsersController],
  providers: [
    UsersService,
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
    { provide: PROFILE_REPOSITORY, useClass: PrismaProfileRepository },
    { provide: CONSENT_REPOSITORY, useClass: PrismaConsentRepository },
  ],
  exports: [UsersService],
})
export class UsersModule {}
