/** A server-side session backing a refresh token (ADR 0005). */
export interface Session {
  readonly id: string;
  readonly userId: string;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
  readonly createdAt: Date;
}

/** Input to open a new session. Stores only the refresh-token hash. */
export interface CreateSessionInput {
  readonly userId: string;
  readonly refreshTokenHash: string;
  readonly expiresAt: Date;
  readonly userAgent?: string | null;
  readonly ip?: string | null;
}
