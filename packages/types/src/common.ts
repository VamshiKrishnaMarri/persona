/**
 * Cross-cutting primitive and entity shapes.
 *
 * These are hand-written, zero-dependency types. Persistence conventions
 * (UUID primary keys, soft deletes, audit timestamps) are enforced by Prisma
 * (see docs/0004-database.md); these interfaces mirror them for the app layer.
 */

/** A v4 UUID string. Branded for documentation; not enforced at runtime. */
export type UUID = string;

/** ISO-8601 timestamp string. */
export type ISODateString = string;

/** A value that may be explicitly absent. */
export type Nullable<T> = T | null;

/** Audit timestamps present on every persisted entity. */
export interface Timestamped {
  readonly createdAt: ISODateString;
  readonly updatedAt: ISODateString;
}

/** Soft-delete marker. `deletedAt === null` means the row is live. */
export interface SoftDeletable {
  readonly deletedAt: Nullable<ISODateString>;
}

/** The base every persisted domain entity extends. */
export interface BaseEntity extends Timestamped, SoftDeletable {
  readonly id: UUID;
}

/** Standard cursor-based pagination envelope. */
export interface Paginated<T> {
  readonly items: readonly T[];
  readonly nextCursor: Nullable<string>;
}
