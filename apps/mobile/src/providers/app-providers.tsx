import type { ReactNode } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient } from '../lib/query-client';

export interface AppProvidersProps {
  children: ReactNode;
}

/**
 * Global provider stack. Order matters: safe-area → server-state → navigation.
 * Keeping this in one place makes the app's cross-cutting dependencies explicit.
 */
export function AppProviders({ children }: AppProvidersProps): JSX.Element {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <NavigationContainer>{children}</NavigationContainer>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
