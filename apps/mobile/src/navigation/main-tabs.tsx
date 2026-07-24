import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { NavigatorScreenParams } from '@react-navigation/native';
import { HomeScreen } from '../screens/home/home.screen';
import { ComingSoonScreen } from '../screens/coming-soon.screen';
import { WardrobeStack } from '../features/wardrobe/wardrobe-stack';
import type { WardrobeStackParamList } from '../features/wardrobe/wardrobe-stack';
import { CaptureScreen } from '../features/wardrobe/capture/capture.screen';
import { SizingStack } from '../features/sizing/sizing-stack';
import { TabBar } from './tab-bar';

/**
 * Main app shell. `Add` is the ＋ action; `Fit` hosts the Body Profile → size
 * recommendation flow (Phase 2, the brand-facing demo). `Profile` has no
 * approved design yet, so it shows an honest placeholder.
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- must be a `type` to satisfy React Navigation's ParamListBase index-signature constraint.
export type MainTabsParamList = {
  Home: undefined;
  Wardrobe: NavigatorScreenParams<WardrobeStackParamList> | undefined;
  Add: undefined;
  Fit: undefined;
  Profile: undefined;
};

const Tab = createBottomTabNavigator<MainTabsParamList>();

export function MainTabs(): JSX.Element {
  return (
    <Tab.Navigator tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Wardrobe" component={WardrobeStack} />
      <Tab.Screen name="Add" component={CaptureScreen} />
      <Tab.Screen name="Fit" component={SizingStack} />
      <Tab.Screen name="Profile">
        {() => (
          <ComingSoonScreen
            title="Profile"
            note="Design not yet in the approved source — raised in Design Review 0001."
          />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
}
