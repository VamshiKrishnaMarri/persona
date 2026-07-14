/**
 * Domain error hierarchy. Transport layers (HTTP, etc.) map these to their own
 * status codes; the domain never imports transport concerns (see
 * docs/0017-error-handling.md). Every error carries a stable, machine-readable
 * `code` that clients branch on — never the human-readable `message`.
 */

/** Base class for all recoverable, expected domain errors. */
export class DomainError extends Error {
  /** Stable, machine-readable code for clients and logs. */
  public readonly code: string;

  /** Optional structured, client-safe context (e.g. per-field validation issues). */
  public readonly details?: unknown;

  constructor(code: string, message: string, details?: unknown) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.details = details;
  }
}

/** Input failed schema or semantic validation. Maps to HTTP 400. */
export class ValidationError extends DomainError {
  constructor(message = 'Validation failed', details?: unknown) {
    super('VALIDATION_FAILED', message, details);
  }
}

/** No valid session/credentials were presented. Maps to HTTP 401. */
export class UnauthenticatedError extends DomainError {
  constructor(message = 'Authentication required') {
    super('UNAUTHENTICATED', message);
  }
}

/** The caller is authenticated but not permitted to perform the action. HTTP 403. */
export class ForbiddenError extends DomainError {
  constructor(message = 'Forbidden') {
    super('FORBIDDEN', message);
  }
}

/** A requested resource does not exist (or is soft-deleted). Maps to HTTP 404. */
export class NotFoundError extends DomainError {
  constructor(message = 'Resource not found') {
    super('NOT_FOUND', message);
  }
}

/** A state conflict (duplicate, version race). Maps to HTTP 409. */
export class ConflictError extends DomainError {
  constructor(message = 'Conflict') {
    super('CONFLICT', message);
  }
}
