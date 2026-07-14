import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { HomeScreen } from '../screens/home/home.screen';

/**
 * Type-safe route map. Extended as screens are added (see docs/0005-mobile.md).
 *
 * Declared as a `type` (not an `interface`) so it satisfies React Navigation's
 * `ParamListBase` index-signature constraint — interfaces do not implicitly
 * carry an index signature, which breaks `createNativeStackNavigator<…>()`.
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- must be a `type`, not an `interface`, to satisfy React Navigation's ParamListBase index-signature constraint.
export type RootStackParamList = {
  Home: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

/** Root navigation stack. In M0 it contains a single placeholder screen. */
export function RootNavigator(): JSX.Element {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Home" component={HomeScreen} />
    </Stack.Navigator>
  );
}
