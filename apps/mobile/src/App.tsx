import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import {
  useFonts,
  Inter_300Light,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import { AppProviders } from './providers/app-providers';
import { RootNavigator } from './navigation/root-navigator';
import { bootstrapDevSession } from './lib/auth-store';
import '../global.css';

/**
 * Application root. Composition only — it wires providers and the navigator.
 * Loads the interim Inter type family (approved until Satoshi is bundled) and
 * gates the first render on it so the type never flashes a fallback.
 */
export function App(): JSX.Element {
  const [fontsLoaded] = useFonts({
    Inter_300Light,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  // Establish a dev API session up front (temporary until real auth ships) so
  // guarded screens (Wardrobe, Capture) work without a first-call 401.
  useEffect(() => {
    void bootstrapDevSession();
  }, []);

  return (
    <AppProviders>
      <StatusBar style="light" />
      {fontsLoaded ? <RootNavigator /> : <View style={{ flex: 1, backgroundColor: '#0B0B0D' }} />}
    </AppProviders>
  );
}
