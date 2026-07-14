import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

/** Claims carried by a signed access token. */
export interface AccessTokenClaims {
  /** Subject — the user id. */
  readonly sub: string;
}

/** A freshly minted opaque refresh token and the hash to persist for it. */
export interface GeneratedRefreshToken {
  /** Returned to the client exactly once; never stored. */
  readonly token: string;
  /** Stored server-side as `Session.refreshTokenHash` (ADR 0005). */
  readonly tokenHash: string;
}

/**
 * Issues and verifies auth tokens (ADR 0007). Access tokens are short-lived
 * signed JWTs; refresh tokens are opaque high-entropy strings whose SHA-256 hash
 * is the only thing persisted — so a database leak never exposes a usable token.
 */
@Injectable()
export class TokenService {
  constructor(private readonly jwt: JwtService) {}

  async signAccessToken(claims: AccessTokenClaims): Promise<string> {
    return this.jwt.signAsync({ sub: claims.sub });
  }

  async verifyAccessToken(token: string): Promise<AccessTokenClaims> {
    const payload = await this.jwt.verifyAsync<{ sub: string }>(token);
    return { sub: payload.sub };
  }

  generateRefreshToken(): GeneratedRefreshToken {
    const token = randomBytes(32).toString('base64url');
    return { token, tokenHash: this.hashRefreshToken(token) };
  }

  hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
