import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { BarChart3, House, Plus, Shirt, User, type LucideIcon } from 'lucide-react-native';
import { colors, spacing } from '@persona/ui';
import { AppText } from '../components/ui';

const ICONS: Record<string, LucideIcon> = {
  Home: House,
  Wardrobe: Shirt,
  Insights: BarChart3,
  Profile: User,
};

/**
 * The premium bottom navigation (mockup, deviations #1 + roadmap): Home ·
 * Wardrobe · ＋ · Insights · Profile. Shop is replaced by the ＋ add action
 * (a raised ivory affordance); Journey is replaced by Insights.
 */
export function TabBar({ state, navigation }: BottomTabBarProps): JSX.Element {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom > 0 ? insets.bottom : spacing.sm }]}>
      {state.routes.map((route, i) => {
        const focused = state.index === i;
        const onPress = (): void => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
        };

        if (route.name === 'Add') {
          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityLabel="Add a garment"
              onPress={onPress}
              style={styles.addSlot}
            >
              <View style={styles.add}>
                <Plus size={26} color={colors.text.onLight} strokeWidth={2} />
              </View>
            </Pressable>
          );
        }

        const Icon = ICONS[route.name] ?? House;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityState={{ selected: focused }}
            onPress={onPress}
            style={styles.tab}
          >
            <Icon
              size={22}
              color={focused ? colors.text.primary : colors.text.tertiary}
              strokeWidth={1.5}
            />
            <AppText size={10} weight="medium" tone={focused ? 'primary' : 'tertiary'}>
              {route.name}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.black[900],
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  tab: { flex: 1, alignItems: 'center', gap: 4 },
  addSlot: { flex: 1, alignItems: 'center' },
  add: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginTop: -16,
    backgroundColor: colors.ivory[100],
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
});
