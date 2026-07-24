import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { Measurement, SizeRecommendation } from '@persona/types';
import { SizingIntroScreen } from './intro.screen';
import { MeasurementsScreen } from './measurements.screen';
import { RecommendationScreen } from './recommendation.screen';

/**
 * Sizing (Phase 2 — Avatar MVP): enter a body profile + measurements, then see
 * a size recommendation with confidence and fit notes. Manual entry today; the
 * same screens light up with AI-estimated measurements once Gemini is active.
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- must be a `type` for React Navigation's ParamListBase index-signature constraint.
export type SizingStackParamList = {
  SizingIntro: undefined;
  Measurements: undefined;
  Recommendation: {
    recommendation: SizeRecommendation;
    chartId: string;
    chartName: string;
    brandName?: string;
    accentColor?: string;
    fitPhilosophy?: string;
    measurements: Measurement[];
  };
};

const Stack = createNativeStackNavigator<SizingStackParamList>();

export function SizingStack(): JSX.Element {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0B0B0D' } }}
    >
      <Stack.Screen name="SizingIntro" component={SizingIntroScreen} />
      <Stack.Screen name="Measurements" component={MeasurementsScreen} />
      <Stack.Screen name="Recommendation" component={RecommendationScreen} />
    </Stack.Navigator>
  );
}
