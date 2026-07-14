import { JwtService } from '@nestjs/jwt';
import { TokenService } from './token.service';

describe('TokenService', () => {
  let tokens: TokenService;

  beforeEach(() => {
    tokens = new TokenService(
      new JwtService({
        secret: 'test-secret-at-least-32-characters-long!!',
        signOptions: { expiresIn: '15m' },
      }),
    );
  });

  it('signs and verifies an access token round-trip', async () => {
    const token = await tokens.signAccessToken({ sub: 'user-1' });
    const claims = await tokens.verifyAccessToken(token);
    expect(claims.sub).toBe('user-1');
  });

  it('rejects an invalid access token', async () => {
    await expect(tokens.verifyAccessToken('not-a-real-jwt')).rejects.toBeDefined();
  });

  it('generates unique refresh tokens whose hash is stable and matching', () => {
    const first = tokens.generateRefreshToken();
    const second = tokens.generateRefreshToken();

    expect(first.token).not.toBe(second.token);
    expect(first.tokenHash).not.toBe(second.tokenHash);
    // The stored hash is reproducible from the raw token (used at refresh/logout).
    expect(tokens.hashRefreshToken(first.token)).toBe(first.tokenHash);
  });
});
