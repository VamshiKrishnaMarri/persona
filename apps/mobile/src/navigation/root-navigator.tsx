import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { HomeScreen } from '../screens/home/home.screen';
import { WelcomeScreen } from '../screens/onboarding/welcome.screen';

/**
 * Type-safe route map. Extended as screens are added (see docs/0005-mobile.md).
 *
 * Declared as a `type` (not an `interface`) so it satisfies React Navigation's
 * `ParamListBase` index-signature constraint — interfaces do not implicitly
 * carry an index signature, which breaks `createNativeStackNavigator<…>()`.
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- must be a `type`, not an `interface`, to satisfy React Navigation's ParamListBase index-signature constraint.
export type RootStackParamList = {
  Welcome: undefined;
  Home: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * Root navigation stack. Opens on the onboarding welcome; the full onboarding
 * flow and the bottom-tab shell (with Shop replaced by the "+" add action) land
 * as those screens are implemented (see docs/design/0001-mobile-design-implementation.md).
 */
export function RootNavigator(): JSX.Element {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0B0B0D' } }}
    >
      <Stack.Screen name="Welcome">
        {({ navigation }) => (
          <WelcomeScreen
            onGetStarted={() => navigation.navigate('Home')}
            onSignIn={() => navigation.navigate('Home')}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="Home" component={HomeScreen} />
    </Stack.Navigator>
  );
}
