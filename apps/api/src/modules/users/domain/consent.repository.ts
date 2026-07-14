import type { Consent, RecordConsentInput } from './consent.entity';

/** Persistence port for {@link Consent} — an append-mostly ledger (ADR 0006). */
export interface ConsentRepository {
  /** Append a consent decision. */
  record(userId: string, input: RecordConsentInput): Promise<Consent>;
  /** The current (latest) decision per scope for a user. */
  listCurrent(userId: string): Promise<Consent[]>;
}

/** DI token for {@link ConsentRepository}. */
export const CONSENT_REPOSITORY = Symbol('CONSENT_REPOSITORY');
