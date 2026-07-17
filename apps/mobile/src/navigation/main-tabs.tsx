import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { HomeScreen } from '../screens/home/home.screen';
import { ComingSoonScreen } from '../screens/coming-soon.screen';
import { TabBar } from './tab-bar';

/**
 * Main app shell. `Add` is the ＋ action (Shop removed); `Insights` replaces
 * Journey (roadmap adjustment). Wardrobe is the next screen to build; Insights
 * and Profile have no approved design yet, so they show honest placeholders and
 * are raised in the Design Review — not invented here.
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- must be a `type` to satisfy React Navigation's ParamListBase index-signature constraint.
export type MainTabsParamList = {
  Home: undefined;
  Wardrobe: undefined;
  Add: undefined;
  Insights: undefined;
  Profile: undefined;
};

const Tab = createBottomTabNavigator<MainTabsParamList>();

export function MainTabs(): JSX.Element {
  return (
    <Tab.Navigator tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Wardrobe">
        {() => (
          <ComingSoonScreen title="Wardrobe" note="Your collection is the next screen to build." />
        )}
      </Tab.Screen>
      <Tab.Screen name="Add">
        {() => (
          <ComingSoonScreen title="Add a garment" note="The upload flow lands in a later step." />
        )}
      </Tab.Screen>
      <Tab.Screen name="Insights">
        {() => (
          <ComingSoonScreen
            title="Insights"
            note="Design not yet in the approved source — raised in Design Review 0001."
          />
        )}
      </Tab.Screen>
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
