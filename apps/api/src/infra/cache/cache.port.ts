/**
 * The cache boundary. Callers depend on this interface, never on a concrete
 * client (see docs/0018-caching-strategy.md, "everything replaceable" —
 * docs/0001-foundation.md). The Redis adapter is one implementation; tests use
 * an in-memory fake.
 *
 * Contract notes:
 * - Values are serialised as JSON by the implementation; callers pass/receive
 *   plain objects.
 * - Implementations MUST fail open: a backing-store outage degrades to a miss
 *   (get → null) or a no-op (set/del), never a thrown error (docs/0017 §1).
 */
export interface CachePort {
  /** Returns the cached value, or `null` on miss / deserialisation failure. */
  get<T>(key: string): Promise<T | null>;
  /** Stores a value, optionally with a time-to-live in seconds. */
  set<T>(key: string, value: T, ttlSeconds?: number): Promise<void>;
  /** Removes a single key. */
  del(key: string): Promise<void>;
  /** Removes every key beginning with `prefix` (e.g. per-user erasure). */
  delByPrefix(prefix: string): Promise<void>;
  /** Liveness check for readiness probes; resolves `false` if unreachable. */
  ping(): Promise<boolean>;
}

/** DI token for {@link CachePort}. */
export const CACHE = Symbol('CACHE');
