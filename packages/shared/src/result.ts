/**
 * A minimal, explicit Result type for operations that can fail without throwing.
 * Used at service boundaries where a typed failure is clearer than an exception
 * (Constitution: "no magic", "everything testable").
 */
export type Result<T, E = Error> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

/** Construct a successful {@link Result}. */
export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

/** Construct a failed {@link Result}. */
export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}
