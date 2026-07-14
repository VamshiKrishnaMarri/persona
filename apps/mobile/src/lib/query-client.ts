import { QueryClient } from '@tanstack/react-query';

/**
 * Single shared TanStack Query client. Server state lives here; UI state lives
 * in Zustand (see docs/0005-mobile.md → "State Management"). Defaults are
 * conservative and will be tuned as real queries land.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});
