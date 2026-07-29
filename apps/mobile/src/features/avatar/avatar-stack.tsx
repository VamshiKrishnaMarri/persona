import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AvatarHomeScreen } from './avatar-home.screen';
import { AvatarWizardScreen } from './wizard.screen';
import { AvatarResultScreen } from './result.screen';

/**
 * Avatar (Digital Twin) navigation — lives on the Profile tab. Home (current
 * avatar / create CTA) → guided Wizard → Result (processing → success/error).
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- must be a `type` for React Navigation's ParamListBase index-signature constraint.
export type AvatarStackParamList = {
  AvatarHome: undefined;
  AvatarWizard: { regenerate?: boolean } | undefined;
  AvatarResult: { avatarId: string };
};

const Stack = createNativeStackNavigator<AvatarStackParamList>();

export function AvatarStack(): JSX.Element {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0B0B0D' } }}
    >
      <Stack.Screen name="AvatarHome" component={AvatarHomeScreen} />
      <Stack.Screen name="AvatarWizard" component={AvatarWizardScreen} />
      <Stack.Screen name="AvatarResult" component={AvatarResultScreen} />
    </Stack.Navigator>
  );
}
