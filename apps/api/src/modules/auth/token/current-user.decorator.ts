import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from './jwt-auth.guard';

/**
 * Injects the authenticated principal into a handler parameter. Must be used on
 * a route guarded by {@link JwtAuthGuard}, which populates `request.user`.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    if (request.user === undefined) {
      throw new Error('CurrentUser was used on a route without JwtAuthGuard.');
    }
    return request.user;
  },
);
