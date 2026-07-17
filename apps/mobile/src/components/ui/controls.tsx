import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, type LucideIcon } from 'lucide-react-native';
import { colors, radius, spacing } from '@persona/ui';
import { AppText } from './text';

/** Icon shape shared with Lucide icon components. */
export type IconType = LucideIcon;

/** Ivory primary pill (mockup "Primary Button") + a quiet ghost variant. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'ghost';
  disabled?: boolean;
}): JSX.Element {
  const ghost = variant === 'ghost';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        ghost ? styles.ghost : styles.primary,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <AppText weight="semibold" size={16} tone={ghost ? 'primary' : 'onLight'}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Iridescent affirmative CTA (mockup "Looks Good" / "I Wore This"). */
export function GradientButton({
  label,
  onPress,
}: {
  label: string;
  onPress?: () => void;
}): JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.gradWrap, pressed && styles.pressed]}
    >
      <LinearGradient
        colors={colors.gradient.iridescent}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.grad}
      >
        <AppText weight="semibold" size={16} tone="onLight">
          {label}
        </AppText>
      </LinearGradient>
    </Pressable>
  );
}

/** Selectable pill/segmented chip (collection filters, mockup "All · Tops · …"). */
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

/** Selectable list row with icon + check (onboarding goals, mockup 1/5). */
export function OptionRow({
  label,
  icon: Icon,
  selected,
  onPress,
}: {
  label: string;
  icon: IconType;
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

/** Thin step-progress bar (onboarding header, mockup 1/5). */
export function ProgressBar({ step, total }: { step: number; total: number }): JSX.Element {
  const pct = Math.max(0, Math.min(1, total === 0 ? 0 : step / total));
  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: step }}
    >
      <View style={[styles.fill, { width: `${pct * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: radius.full,
    paddingVertical: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: colors.ivory[100] },
  ghost: { borderWidth: 1, borderColor: colors.border },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.4 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: radius.full,
    backgroundColor: colors.black[800],
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipSelected: { backgroundColor: colors.ivory[100], borderColor: colors.ivory[100] },
  gradWrap: { borderRadius: radius.full },
  grad: {
    borderRadius: radius.full,
    paddingVertical: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  track: { height: 3, borderRadius: 2, backgroundColor: colors.black[600], overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.ivory[100], borderRadius: 2 },
});
