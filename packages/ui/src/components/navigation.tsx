import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronLeft, Plus, type LucideIcon } from 'lucide-react-native';
import { colors, elevation, spacing } from '../theme/tokens';
import { AppText } from './text';
import { IconButton } from './buttons';

/** Screen top bar: optional back, centred title, optional trailing slot. */
export function TopBar({
  onBack,
  title,
  trailing,
}: {
  onBack?: () => void;
  title?: string;
  trailing?: ReactNode;
}): JSX.Element {
  return (
    <View style={styles.top}>
      {onBack !== undefined ? (
        <IconButton icon={ChevronLeft} label="Go back" onPress={onBack} size={24} />
      ) : (
        <View style={styles.side} />
      )}
      <AppText weight="semibold" size={16} numberOfLines={1} style={styles.title}>
        {title ?? ''}
      </AppText>
      <View style={styles.trailing}>{trailing}</View>
    </View>
  );
}

export interface NavItem {
  key: string;
  label: string;
  icon: LucideIcon;
}

/**
 * Presentational bottom navigation (mockup). `centerKey` renders a raised ＋
 * affordance (Shop→＋, deviation #1). Purely visual — the app adapts its router
 * state to these props, so the design system stays navigation-agnostic.
 */
export function BottomNavigation({
  items,
  activeKey,
  onSelect,
  centerKey,
  bottomInset = spacing.sm,
}: {
  items: NavItem[];
  activeKey: string;
  onSelect: (key: string) => void;
  centerKey?: string;
  bottomInset?: number;
}): JSX.Element {
  return (
    <View style={[styles.bar, { paddingBottom: bottomInset }]}>
      {items.map((item) => {
        const focused = item.key === activeKey;
        if (item.key === centerKey) {
          return (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              onPress={() => onSelect(item.key)}
              style={styles.addSlot}
            >
              <View style={styles.add}>
                <Plus size={26} color={colors.text.onLight} strokeWidth={2} />
              </View>
            </Pressable>
          );
        }
        const Icon = item.icon;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityState={{ selected: focused }}
            onPress={() => onSelect(item.key)}
            style={styles.tab}
          >
            <Icon
              size={22}
              color={focused ? colors.text.primary : colors.text.tertiary}
              strokeWidth={1.5}
            />
            <AppText size={10} weight="medium" tone={focused ? 'primary' : 'tertiary'}>
              {item.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', height: 44 },
  side: { width: 42 },
  title: { flex: 1, textAlign: 'center' },
  trailing: { minWidth: 42, alignItems: 'flex-end' },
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
    ...elevation.md,
  },
});
