import type { ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UnauthenticatedError } from '@persona/shared';
import { type AuthenticatedUser, JwtAuthGuard } from './jwt-auth.guard';
import { TokenService } from './token.service';

describe('JwtAuthGuard', () => {
  const tokens = new TokenService(
    new JwtService({
      secret: 'test-secret-at-least-32-characters-long!!',
      signOptions: { expiresIn: '15m' },
    }),
  );
  const guard = new JwtAuthGuard(tokens);

  function contextWith(headers: Record<string, string>): {
    ctx: ExecutionContext;
    req: { headers: Record<string, string>; user?: AuthenticatedUser };
  } {
    const req: { headers: Record<string, string>; user?: AuthenticatedUser } = { headers };
    const ctx = {
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;
    return { ctx, req };
  }

  it('rejects a request with no Authorization header', async () => {
    const { ctx } = contextWith({});
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it('rejects a non-Bearer scheme', async () => {
    const { ctx } = contextWith({ authorization: 'Basic abc' });
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it('rejects an invalid bearer token', async () => {
    const { ctx } = contextWith({ authorization: 'Bearer not-a-jwt' });
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it('accepts a valid token and attaches the principal', async () => {
    const token = await tokens.signAccessToken({ sub: 'user-123' });
    const { ctx, req } = contextWith({ authorization: `Bearer ${token}` });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.user).toEqual({ userId: 'user-123' });
  });
});
