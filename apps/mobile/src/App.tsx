import { StatusBar } from 'expo-status-bar';
import { AppProviders } from './providers/app-providers';
import { RootNavigator } from './navigation/root-navigator';
import '../global.css';

/**
 * Application root. Composition only — it wires providers and the navigator.
 * Screens and features live under `src/features` / `src/screens`.
 */
export function App(): JSX.Element {
  return (
    <AppProviders>
      <StatusBar style="light" />
      <RootNavigator />
    </AppProviders>
  );
}
