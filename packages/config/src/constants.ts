/**
 * Application-wide constants. Kept intentionally small — this is not a
 * utility dumping ground (Constitution: "avoid utility dumping grounds").
 */

/** Human-readable product name. */
export const APP_NAME = 'Persona' as const;

/** Global route prefix for the REST surface (see docs/0009-api.md). */
export const API_GLOBAL_PREFIX = 'api' as const;

/** Current API version segment. */
export const API_VERSION = 'v1' as const;
