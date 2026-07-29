import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { TwinStartScreen } from './twin-start.screen';
import { TwinProgressScreen } from './twin-progress.screen';
import { TwinResultScreen } from './twin-result.screen';

/**
 * Digital Twin flow (Profile tab) — the React-Native integration with Human Core.
 * Start → live stage-by-stage Progress → Result (the CanonicalHuman). The app
 * talks only to the Human Core API and stays provider/transport-agnostic.
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- must be a `type` for React Navigation's ParamListBase index-signature constraint.
export type TwinStackParamList = {
  TwinStart: undefined;
  TwinProgress: undefined;
  TwinResult: undefined;
};

const Stack = createNativeStackNavigator<TwinStackParamList>();

export function TwinStack(): JSX.Element {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0B0B0D' } }}
    >
      <Stack.Screen name="TwinStart" component={TwinStartScreen} />
      <Stack.Screen name="TwinProgress" component={TwinProgressScreen} />
      <Stack.Screen name="TwinResult" component={TwinResultScreen} />
    </Stack.Navigator>
  );
}
