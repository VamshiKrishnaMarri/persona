import { Pressable, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { LucideIcon } from 'lucide-react-native';
import { colors, gradients, radius } from '../theme/tokens';
import { AppText } from './text';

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
        colors={gradients.iridescent}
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

/** Circular icon button — header actions, overlays, the tab ＋. */
export function IconButton({
  icon: Icon,
  onPress,
  label,
  size = 22,
  variant = 'ghost',
}: {
  icon: LucideIcon;
  onPress?: () => void;
  label: string;
  size?: number;
  variant?: 'ghost' | 'solid' | 'overlay';
}): JSX.Element {
  const dim = size + 18;
  const bg =
    variant === 'solid'
      ? colors.ivory[100]
      : variant === 'overlay'
        ? 'rgba(11,11,13,0.55)'
        : 'transparent';
  const color = variant === 'solid' ? colors.text.onLight : colors.text.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        {
          width: dim,
          height: dim,
          borderRadius: dim / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: bg,
        },
        pressed && styles.pressed,
      ]}
    >
      <Icon size={size} color={color} strokeWidth={1.5} />
    </Pressable>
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
  gradWrap: { borderRadius: radius.full },
  grad: {
    borderRadius: radius.full,
    paddingVertical: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
