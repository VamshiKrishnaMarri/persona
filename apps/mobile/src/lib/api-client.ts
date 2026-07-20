import { config } from './config';
import { bootstrapDevSession, getAccessToken } from './auth-store';

/** A domain-coded API error (mirrors the backend error envelope, docs/0009). */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ErrorEnvelope {
  error?: { code?: string; message?: string };
}

/**
 * Thin, typed fetch wrapper for the Persona API. Attaches the bearer token when
 * present, parses the stable error envelope into an {@link ApiError}, and
 * returns typed JSON (or `undefined` for 204). Callers never touch `fetch`.
 */
export async function apiFetch<T>(path: string, init?: RequestInit, retry = true): Promise<T> {
  const token = getAccessToken();
  const res = await fetch(`${config.apiBaseUrl}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(token !== null ? { authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });

  // Dev session missing/expired → sign in once and retry transparently.
  if (res.status === 401 && retry) {
    const refreshed = await bootstrapDevSession();
    if (refreshed !== null) {
      return apiFetch<T>(path, init, false);
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const body: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    const envelope = body as ErrorEnvelope;
    throw new ApiError(
      envelope.error?.code ?? 'ERROR',
      envelope.error?.message ?? 'Something went wrong.',
      res.status,
    );
  }
  return body as T;
}
