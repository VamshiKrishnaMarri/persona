/**
 * Runtime configuration read from Expo public env. `EXPO_PUBLIC_API_URL` points
 * the client at the backend (defaults to a local dev server). On a device/
 * emulator this must be the machine's LAN address, not localhost.
 */
export const config = {
  apiBaseUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1',
} as const;
