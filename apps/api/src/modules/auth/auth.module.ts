import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PASSWORD_HASHER } from './domain/password-hasher';
import { SESSION_REPOSITORY } from './domain/session.repository';
import { Argon2PasswordHasher } from './infra/argon2-password-hasher';
import { PrismaSessionRepository } from './infra/prisma-session.repository';

/**
 * Auth — identity verification and session management (docs/0006-backend.md,
 * docs/0010-security.md). Depends on Users (in-process port) for account
 * persistence; token signing + the guard come from the global AuthTokenModule.
 * Repository/hasher ports bound to their adapters here (ADR 0006/0007).
 */
@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    { provide: PASSWORD_HASHER, useClass: Argon2PasswordHasher },
    { provide: SESSION_REPOSITORY, useClass: PrismaSessionRepository },
  ],
})
export class AuthModule {}
