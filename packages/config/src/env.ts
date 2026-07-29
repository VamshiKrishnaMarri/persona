import { z } from 'zod';

/**
 * The authoritative schema for server-side environment variables.
 *
 * We validate at process start and fail fast with a readable error rather than
 * letting `undefined` leak into runtime. Consumers call {@link parseServerEnv}
 * with an explicit source (usually `process.env`) — the schema never reads the
 * environment itself, which keeps it pure and testable.
 *
 * Variables are grouped by the sprint that introduces them. R2 secrets are
 * optional until the Media slice wires them (the storage adapter validates their
 * presence at use time, so the API still boots without them).
 */
export const serverEnvSchema = z.object({
  // ── Foundation (M0) ─────────────────────────────────────────────────────────
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(3000),
  API_HOST: z.string().min(1).default('0.0.0.0'),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),

  // ── Observability (docs/0015-observability.md) ──────────────────────────────
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  // ── Auth (Sprint 2 · docs/0010-security.md, ADR 0007) ───────────────────────
  /** Secret used to sign access-token JWTs. Required; must be strong. */
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  /** Access-token lifetime as an `ms`-style duration string (e.g. "15m"). */
  JWT_ACCESS_TTL: z.string().min(1).default('15m'),
  /** Refresh-token (opaque, server-side session) lifetime, in days. */
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),

  // ── Cloudflare R2 storage (Media slice · optional until then) ────────────────
  R2_ACCOUNT_ID: z.string().min(1).optional(),
  R2_ACCESS_KEY_ID: z.string().min(1).optional(),
  R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  R2_BUCKET: z.string().min(1).optional(),
  /** Full S3-compatible endpoint; if omitted, derived from R2_ACCOUNT_ID. */
  R2_ENDPOINT: z.string().url().optional(),

  // ── AI Gateway / Vision (Slice 4 · docs/0007-ai.md, ADR 0011) ────────────────
  /**
   * Active vision provider adapter. `stub` is a deterministic placeholder used
   * while the production provider is being benchmarked (ADR 0011 — selection
   * stays open); real providers are added as adapters behind `IAiGateway`.
   */
  AI_VISION_PROVIDER: z.enum(['stub', 'gemini', 'claude', 'openai']).default('stub'),
  /**
   * Feature flag for the garment-analysis pipeline. Off by default; the analysis
   * endpoint is disabled unless this is `true` (ADR 0011 — feature-flagged).
   */
  VISION_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),

  /** Google Gemini API key — enables the real vision adapter (AI_VISION_PROVIDER=gemini). */
  GEMINI_API_KEY: z.string().min(1).optional(),
  /**
   * Gemini model id for vision. Default `gemini-flash-latest` — validated to have
   * quota + vision on our key during activation (2026-07-25), where the older
   * `gemini-2.0-flash` returned 429 RESOURCE_EXHAUSTED. Override to pin a specific
   * model when we intentionally migrate. See docs/0022-gemini-activation.md.
   */
  GEMINI_MODEL: z.string().min(1).default('gemini-flash-latest'),

  /**
   * Active 3D-avatar generation provider. `mock` produces a real (small) GLB +
   * preview locally with no external API — the default, so avatar generation
   * works offline and in CI. `hunyuan`/`instantmesh` are real reconstruction
   * backends added as adapters behind `AvatarProvider`; swapping is a config
   * change, never a business-logic edit.
   */
  AVATAR_PROVIDER: z.enum(['mock', 'hunyuan', 'instantmesh']).default('mock'),
  /** Tencent Hunyuan3D API key — required only when AVATAR_PROVIDER=hunyuan. */
  HUNYUAN_API_KEY: z.string().min(1).optional(),
  /** Hunyuan3D endpoint base URL (override for region/self-hosted). */
  HUNYUAN_ENDPOINT: z.string().url().optional(),
  /** InstantMesh endpoint base URL — required only when AVATAR_PROVIDER=instantmesh. */
  INSTANTMESH_ENDPOINT: z.string().url().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Validate and coerce a raw environment source into a typed {@link ServerEnv}.
 *
 * @param source - The raw environment (e.g. `process.env`).
 * @returns The parsed, typed environment.
 * @throws {Error} A formatted error listing every invalid/missing variable.
 */
export function parseServerEnv(source: Record<string, unknown>): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return result.data;
}
