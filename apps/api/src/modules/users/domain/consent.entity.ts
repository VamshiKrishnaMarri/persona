/** Consentable capabilities (mirrors the Prisma `ConsentScope` enum values). */
export type ConsentScope = 'camera' | 'photos' | 'location' | 'calendar' | 'analytics';

/** Where a consent decision was captured (mirrors `ConsentSource`). */
export type ConsentSource = 'onboarding' | 'settings';

/** A single consent grant/revocation record. */
export interface Consent {
  readonly id: string;
  readonly userId: string;
  readonly scope: ConsentScope;
  readonly granted: boolean;
  readonly grantedAt: Date;
  readonly revokedAt: Date | null;
  readonly source: ConsentSource;
}

/** Input to record a consent decision. */
export interface RecordConsentInput {
  readonly scope: ConsentScope;
  readonly granted: boolean;
  readonly source: ConsentSource;
}
