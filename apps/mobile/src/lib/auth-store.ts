import { create } from 'zustand';

/**
 * Holds the access token used to authenticate API calls. The login slice (not
 * yet built — raised in Design Review 0001) sets it after sign-in. For dev
 * against a live backend, `EXPO_PUBLIC_DEV_TOKEN` seeds it so the Wardrobe
 * Experience can be exercised end-to-end before auth ships.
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
