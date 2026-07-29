import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { AdviceRequest } from '@persona/types';
import { StyleMeScreen } from './style-me.screen';
import { OutfitsScreen } from './outfits.screen';

/**
 * AI Fashion Advisor (Phase 3+) — the app's companion surface. Describe the
 * look you want and pick a mode on Style Me; Outfits presents curated looks —
 * from your wardrobe, completed with a few key pieces, or inspired from scratch.
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- must be a `type` for React Navigation's ParamListBase index-signature constraint.
export type StylistStackParamList = {
  StyleMe: undefined;
  Outfits: { request: AdviceRequest };
};

const Stack = createNativeStackNavigator<StylistStackParamList>();

export function StylistStack(): JSX.Element {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0B0B0D' } }}
    >
      <Stack.Screen name="StyleMe" component={StyleMeScreen} />
      <Stack.Screen name="Outfits" component={OutfitsScreen} />
    </Stack.Navigator>
  );
}
