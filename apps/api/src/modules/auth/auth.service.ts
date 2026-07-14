import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UnauthenticatedError } from '@persona/shared';
import type { ServerEnv } from '@persona/config';
import { UsersService } from '../users/users.service';
import { PASSWORD_HASHER } from './domain/password-hasher';
import type { PasswordHasher } from './domain/password-hasher';
import { SESSION_REPOSITORY } from './domain/session.repository';
import type { SessionRepository } from './domain/session.repository';
import { TokenService } from './token/token.service';

/** The credentials + tokens returned by a successful auth operation. */
export interface AuthResult {
  readonly userId: string;
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly tokenType: 'Bearer';
  readonly accessTokenTtl: string;
}

/** Email/password credentials plus optional request metadata for the session. */
export interface CredentialsInput {
  readonly email: string;
  readonly password: string;
  readonly userAgent?: string | null;
  readonly ip?: string | null;
}

const MS_PER_DAY = 86_400_000;

/**
 * The sole issuer/validator of sessions (docs/0010-security.md). Framework-thin:
 * it hashes/verifies via the {@link PasswordHasher} port, mints tokens via
 * {@link TokenService}, persists refresh sessions via the {@link SessionRepository}
 * port, and delegates all account persistence to {@link UsersService} — it never
 * touches the users tables directly.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly tokens: TokenService,
    private readonly config: ConfigService<ServerEnv, true>,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
  ) {}

  async register(input: CredentialsInput): Promise<AuthResult> {
    const passwordHash = await this.hasher.hash(input.password);
    const user = await this.users.createUser({
      email: normalizeEmail(input.email),
      passwordHash,
    });
    return this.issueSession(user.id, input.userAgent, input.ip);
  }

  async login(input: CredentialsInput): Promise<AuthResult> {
    const user = await this.users.findByEmailWithCredentials(normalizeEmail(input.email));
    // Same error whether the user is missing or the password is wrong (no user enumeration).
    if (user === null || user.passwordHash === null) {
      throw new UnauthenticatedError('Invalid email or password');
    }
    const matches = await this.hasher.verify(user.passwordHash, input.password);
    if (!matches) {
      throw new UnauthenticatedError('Invalid email or password');
    }
    return this.issueSession(user.id, input.userAgent, input.ip);
  }

  async refresh(refreshToken: string): Promise<AuthResult> {
    const session = await this.sessions.findByRefreshHash(
      this.tokens.hashRefreshToken(refreshToken),
    );
    if (
      session === null ||
      session.revokedAt !== null ||
      session.expiresAt.getTime() <= Date.now()
    ) {
      throw new UnauthenticatedError('Invalid or expired refresh token');
    }
    // Rotate: revoke the presented session and open a fresh one.
    await this.sessions.revoke(session.id);
    return this.issueSession(session.userId);
  }

  async logout(refreshToken: string): Promise<void> {
    const session = await this.sessions.findByRefreshHash(
      this.tokens.hashRefreshToken(refreshToken),
    );
    if (session !== null && session.revokedAt === null) {
      await this.sessions.revoke(session.id);
    }
  }

  private async issueSession(
    userId: string,
    userAgent?: string | null,
    ip?: string | null,
  ): Promise<AuthResult> {
    const refresh = this.tokens.generateRefreshToken();
    const ttlDays = this.config.get('JWT_REFRESH_TTL_DAYS', { infer: true });
    await this.sessions.create({
      userId,
      refreshTokenHash: refresh.tokenHash,
      expiresAt: new Date(Date.now() + ttlDays * MS_PER_DAY),
      userAgent: userAgent ?? null,
      ip: ip ?? null,
    });
    const accessToken = await this.tokens.signAccessToken({ sub: userId });
    return {
      userId,
      accessToken,
      refreshToken: refresh.token,
      tokenType: 'Bearer',
      accessTokenTtl: this.config.get('JWT_ACCESS_TTL', { infer: true }),
    };
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
