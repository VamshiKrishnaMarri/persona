import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { NavigatorScreenParams } from '@react-navigation/native';
import { StylistStack } from '../features/stylist/stylist-stack';
import { AvatarStack } from '../features/avatar/avatar-stack';
import { WardrobeStack } from '../features/wardrobe/wardrobe-stack';
import type { WardrobeStackParamList } from '../features/wardrobe/wardrobe-stack';
import { CaptureScreen } from '../features/wardrobe/capture/capture.screen';
import { SizingStack } from '../features/sizing/sizing-stack';
import { TabBar } from './tab-bar';

/**
 * Main app shell. `Style` is the AI Stylist — the companion front door (Phase
 * 3). `Add` is the ＋ action; `Fit` hosts the Body Profile → size recommendation
 * flow (Phase 2). `Profile` has no approved design yet, so it shows an honest
 * placeholder.
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- must be a `type` to satisfy React Navigation's ParamListBase index-signature constraint.
export type MainTabsParamList = {
  Style: undefined;
  Wardrobe: NavigatorScreenParams<WardrobeStackParamList> | undefined;
  Add: undefined;
  Fit: undefined;
  Profile: undefined;
};

const Tab = createBottomTabNavigator<MainTabsParamList>();

export function MainTabs(): JSX.Element {
  return (
    <Tab.Navigator tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tab.Screen name="Style" component={StylistStack} />
      <Tab.Screen name="Wardrobe" component={WardrobeStack} />
      <Tab.Screen name="Add" component={CaptureScreen} />
      <Tab.Screen name="Fit" component={SizingStack} />
      <Tab.Screen name="Profile" component={AvatarStack} />
    </Tab.Navigator>
  );
}
