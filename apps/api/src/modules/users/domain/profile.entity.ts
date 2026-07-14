/** Stated identity/preference facts for an account (distinct from derived taste). */
export interface Profile {
  readonly id: string;
  readonly userId: string;
  readonly displayName: string | null;
  readonly locale: string;
  readonly timezone: string;
  /** Free-form stated preferences: fabrics avoided, colours never worn, etc. */
  readonly preferences: Record<string, unknown>;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/** Partial profile update (used for both onboarding create and later edits). */
export interface UpsertProfileInput {
  readonly displayName?: string | null;
  readonly locale?: string;
  readonly timezone?: string;
  readonly preferences?: Record<string, unknown>;
}
