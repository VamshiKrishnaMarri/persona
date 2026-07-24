import { Pressable, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { AppText, colors, radius, spacing } from '@persona/ui';

/** Initials for a brand mark — first letters of up to two words. */
export function monogramOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0]?.[0] ?? ''}${words[1]?.[0] ?? ''}`.toUpperCase();
  return name.trim().slice(0, 2).toUpperCase();
}

/** A selectable brand row: accent monogram, name, and fit philosophy. */
export function BrandCard({
  name,
  philosophy,
  accent,
  selected,
  onPress,
}: {
  name: string;
  philosophy: string;
  accent: string;
  selected: boolean;
  onPress: () => void;
}): JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.card, selected ? styles.selected : null]}
    >
      <View style={[styles.mono, { backgroundColor: accent }]}>
        <AppText weight="semibold" size={15}>
          {monogramOf(name)}
        </AppText>
      </View>
      <View style={styles.info}>
        <AppText weight="semibold" size={16}>
          {name}
        </AppText>
        <AppText tone="secondary" size={13} numberOfLines={1}>
          {philosophy}
        </AppText>
      </View>
      {selected ? <Check size={20} color={colors.gold[400]} strokeWidth={2.5} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.black[800],
  },
  selected: { borderColor: colors.gold[400], backgroundColor: colors.black[700] },
  mono: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 2 },
});
