/**
 * Test environment defaults. Imported FIRST by the app fixture — before
 * `AppModule` — because `ConfigModule.forRoot({ validate })` reads and validates
 * the environment at import time. Setting these in a function that runs after
 * the import would be too late.
 */
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://persona:persona@localhost:5432/persona';
process.env.REDIS_URL ??= 'redis://localhost:6379';
process.env.JWT_ACCESS_SECRET ??= 'test-secret-at-least-32-characters-long!!';
process.env.LOG_LEVEL = 'error';
process.env.AI_VISION_PROVIDER = 'stub';
process.env.VISION_ENABLED = 'true';
