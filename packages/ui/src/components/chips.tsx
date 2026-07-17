import { Pressable, StyleSheet, View } from 'react-native';
import { Check, type LucideIcon } from 'lucide-react-native';
import { colors, radius, spacing } from '../theme/tokens';
import { AppText } from './text';

/** Selectable pill (mockup "All · Tops · …" segmented filters). */
export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}): JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <AppText size={13} weight="medium" tone={selected ? 'onLight' : 'secondary'}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** A filter chip — same affordance as {@link Chip}, named for filter rows. */
export const FilterChip = Chip;

/** Selectable list row with icon + trailing check (onboarding goals). */
export function OptionRow({
  label,
  icon: Icon,
  selected,
  onPress,
}: {
  label: string;
  icon: LucideIcon;
  selected: boolean;
  onPress: () => void;
}): JSX.Element {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.row, selected && styles.rowSelected]}
    >
      <Icon
        size={18}
        color={selected ? colors.gold[400] : colors.text.secondary}
        strokeWidth={1.5}
      />
      <AppText weight="medium" size={15} style={styles.rowLabel}>
        {label}
      </AppText>
      <View style={[styles.check, selected && styles.checkSelected]}>
        {selected ? <Check size={13} color={colors.text.onLight} strokeWidth={2.5} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: radius.full,
    backgroundColor: colors.black[800],
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipSelected: { backgroundColor: colors.ivory[100], borderColor: colors.ivory[100] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 15,
    paddingHorizontal: spacing.md,
    borderRadius: 14,
    backgroundColor: colors.black[800],
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowSelected: { borderColor: colors.gold[500], backgroundColor: '#17140E' },
  rowLabel: { flex: 1 },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSelected: { backgroundColor: colors.gold[400], borderColor: colors.gold[400] },
});
