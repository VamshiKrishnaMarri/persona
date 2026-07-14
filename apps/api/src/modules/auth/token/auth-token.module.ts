import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { ServerEnv } from '@persona/config';
import { JwtAuthGuard } from './jwt-auth.guard';
import { TokenService } from './token.service';

/**
 * Provides access-token signing/verification and the {@link JwtAuthGuard}.
 *
 * Global and dependency-free (it does not import the Users or Auth modules) so
 * both can use the guard without a circular import: Auth → Users and both →
 * AuthToken, with AuthToken depending on nothing (ADR 0006 boundary hygiene).
 */
@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<ServerEnv, true>) => ({
        secret: config.get('JWT_ACCESS_SECRET', { infer: true }),
        signOptions: { expiresIn: config.get('JWT_ACCESS_TTL', { infer: true }) },
      }),
    }),
  ],
  providers: [TokenService, JwtAuthGuard],
  exports: [TokenService, JwtAuthGuard],
})
export class AuthTokenModule {}
