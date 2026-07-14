import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { UnauthenticatedError } from '@persona/shared';
import type { Request } from 'express';
import { TokenService } from './token.service';

/** The authenticated principal attached to a request after the guard passes. */
export interface AuthenticatedUser {
  readonly userId: string;
}

/**
 * Validates the `Authorization: Bearer <jwt>` access token and attaches the
 * principal to the request. Stateless: it trusts a validly-signed, unexpired
 * access token; revocation is enforced at the (stateful) refresh step
 * (docs/0010-security.md, ADR 0005). Applied per-route via `@UseGuards`.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly tokens: TokenService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const token = this.extractBearer(request);
    if (token === null) {
      throw new UnauthenticatedError('Missing bearer token');
    }
    try {
      const claims = await this.tokens.verifyAccessToken(token);
      request.user = { userId: claims.sub };
      return true;
    } catch {
      throw new UnauthenticatedError('Invalid or expired token');
    }
  }

  private extractBearer(request: Request): string | null {
    const header = request.headers.authorization;
    if (typeof header !== 'string') return null;
    const [scheme, value] = header.split(' ');
    return scheme === 'Bearer' && value !== undefined && value.length > 0 ? value : null;
  }
}
