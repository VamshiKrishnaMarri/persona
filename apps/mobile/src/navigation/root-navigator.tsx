import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { HomeScreen } from '../screens/home/home.screen';
import { WelcomeScreen } from '../screens/onboarding/welcome.screen';
import { GoalsScreen } from '../screens/onboarding/goals.screen';
import { StyleScreen } from '../screens/onboarding/style.screen';
import { UploadOutfitScreen } from '../screens/onboarding/upload-outfit.screen';

/**
 * Type-safe route map. Extended as screens are added (see docs/0005-mobile.md and
 * the Design Review docs/design/0001-mobile-design-implementation.md).
 *
 * Declared as a `type` (not an `interface`) so it satisfies React Navigation's
 * `ParamListBase` index-signature constraint — interfaces do not implicitly
 * carry an index signature, which breaks `createNativeStackNavigator<…>()`.
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- must be a `type`, not an `interface`, to satisfy React Navigation's ParamListBase index-signature constraint.
export type RootStackParamList = {
  Welcome: undefined;
  Goals: undefined;
  Style: undefined;
  UploadOutfit: undefined;
  Home: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * Root navigation stack. Runs the approved onboarding flow (welcome → goals →
 * style → upload a loved outfit) into the app. The bottom-tab shell — Home ·
 * Wardrobe · ＋ · Journey · Profile (Shop replaced by ＋, deviation #1) — lands
 * with Home. Onboarding answers will be lifted into shared state as those flows
 * are wired to the API.
 */
export function RootNavigator(): JSX.Element {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0B0B0D' } }}
    >
      <Stack.Screen name="Welcome">
        {({ navigation }) => (
          <WelcomeScreen
            onGetStarted={() => navigation.navigate('Goals')}
            onSignIn={() => navigation.navigate('Home')}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="Goals">
        {({ navigation }) => (
          <GoalsScreen
            onBack={() => navigation.goBack()}
            onNext={() => navigation.navigate('Style')}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="Style">
        {({ navigation }) => (
          <StyleScreen
            onBack={() => navigation.goBack()}
            onNext={() => navigation.navigate('UploadOutfit')}
            onSkip={() => navigation.navigate('UploadOutfit')}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="UploadOutfit">
        {({ navigation }) => (
          <UploadOutfitScreen
            onBack={() => navigation.goBack()}
            onNext={() => navigation.navigate('Home')}
            onSkip={() => navigation.navigate('Home')}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="Home" component={HomeScreen} />
    </Stack.Navigator>
  );
}
