import { create } from 'zustand';
import { config } from './config';

/**
 * Holds the access token used to authenticate API calls. Until the real login
 * slice ships, a dev session is bootstrapped automatically against the live
 * backend (register-or-login with dev credentials) so the product flow works
 * end-to-end. `EXPO_PUBLIC_DEV_TOKEN` still seeds it if provided.
 */
interface AuthState {
  accessToken: string | null;
  setToken: (token: string | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: process.env.EXPO_PUBLIC_DEV_TOKEN ?? null,
  setToken: (accessToken) => set({ accessToken }),
}));

/** Non-hook accessor for the API client. */
export const getAccessToken = (): string | null => useAuthStore.getState().accessToken;

const DEV_EMAIL = process.env.EXPO_PUBLIC_DEV_EMAIL ?? 'dev@persona.app';
const DEV_PASSWORD = process.env.EXPO_PUBLIC_DEV_PASSWORD ?? 'devpassword123';

interface TokenResponse {
  accessToken?: string;
}

async function tokenFrom(path: string): Promise<string | null> {
  try {
    const res = await fetch(`${config.apiBaseUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: DEV_EMAIL, password: DEV_PASSWORD }),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as TokenResponse;
    return body.accessToken ?? null;
  } catch {
    return null;
  }
}

let inflight: Promise<string | null> | null = null;

/**
 * Ensure a valid dev access token exists (register the dev user if new, else log
 * in), store it, and return it. De-duplicated so concurrent 401s trigger a single
 * sign-in. Temporary until the real auth slice replaces it.
 */
export async function bootstrapDevSession(): Promise<string | null> {
  if (inflight !== null) return inflight;
  inflight = (async () => {
    const token = (await tokenFrom('/auth/register')) ?? (await tokenFrom('/auth/login'));
    if (token !== null) useAuthStore.getState().setToken(token);
    inflight = null;
    return token;
  })();
  return inflight;
}
