import { parseServerEnv } from '@persona/config';

/**
 * Guards the fail-fast boot contract (docs/0006-backend.md). parseServerEnv is a
 * public export of @persona/config; the API depends on it to refuse to boot on
 * misconfiguration, so its behaviour is verified here from the consumer side.
 */
describe('parseServerEnv', () => {
  const valid = {
    DATABASE_URL: 'postgresql://persona:persona@localhost:5432/persona',
    REDIS_URL: 'redis://localhost:6379',
    JWT_ACCESS_SECRET: 'a-sufficiently-long-development-secret-value',
  };

  it('applies documented defaults and coerces types', () => {
    const env = parseServerEnv({ ...valid, API_PORT: '3000' });
    expect(env.NODE_ENV).toBe('development');
    expect(env.API_PORT).toBe(3000); // coerced string → number
    expect(env.LOG_LEVEL).toBe('info');
    expect(env.JWT_ACCESS_TTL).toBe('15m');
    expect(env.JWT_REFRESH_TTL_DAYS).toBe(30);
  });

  it('throws when a required variable is missing', () => {
    const { DATABASE_URL: _omitted, ...rest } = valid;
    expect(() => parseServerEnv(rest)).toThrow(/DATABASE_URL/);
  });

  it('rejects a JWT secret shorter than 32 characters', () => {
    expect(() => parseServerEnv({ ...valid, JWT_ACCESS_SECRET: 'too-short' })).toThrow(
      /JWT_ACCESS_SECRET/,
    );
  });

  it('rejects a non-URL DATABASE_URL', () => {
    expect(() => parseServerEnv({ ...valid, DATABASE_URL: 'not-a-url' })).toThrow();
  });
});
