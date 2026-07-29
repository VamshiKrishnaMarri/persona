import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Plus, Ruler, Shirt, Sparkles, User, type LucideIcon } from 'lucide-react-native';
import { BottomNavigation, type NavItem } from '@persona/ui';

const ICONS: Record<string, LucideIcon> = {
  Style: Sparkles,
  Wardrobe: Shirt,
  Add: Plus,
  Fit: Ruler,
  Profile: User,
};

/**
 * Adapts React Navigation's tab state to the design-system `BottomNavigation`
 * (Home · Wardrobe · ＋ · Insights · Profile). The design system stays
 * navigation-agnostic; this thin adapter owns the router coupling.
 */
export function TabBar({ state, navigation }: BottomTabBarProps): JSX.Element {
  const insets = useSafeAreaInsets();
  const items: NavItem[] = state.routes.map((route) => ({
    key: route.name,
    label: route.name,
    icon: ICONS[route.name] ?? Sparkles,
  }));
  const activeKey = state.routes[state.index]?.name ?? 'Style';

  return (
    <BottomNavigation
      items={items}
      activeKey={activeKey}
      centerKey="Add"
      bottomInset={insets.bottom > 0 ? insets.bottom : undefined}
      onSelect={(key) => {
        const route = state.routes.find((r) => r.name === key);
        if (route === undefined) return;
        const event = navigation.emit({
          type: 'tabPress',
          target: route.key,
          canPreventDefault: true,
        });
        if (key !== activeKey && !event.defaultPrevented) navigation.navigate(route.name);
      }}
    />
  );
}
