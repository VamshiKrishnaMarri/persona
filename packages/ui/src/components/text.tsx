import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type TextProps } from 'react-native';
import { colors, radius, typography } from '../theme/tokens';

type Weight = keyof typeof typography.family;
type Tone = 'primary' | 'secondary' | 'tertiary' | 'onLight' | 'accent';

const TONE: Record<Tone, string> = {
  primary: colors.text.primary,
  secondary: colors.text.secondary,
  tertiary: colors.text.tertiary,
  onLight: colors.text.onLight,
  accent: colors.gold[400],
};

export interface AppTextProps extends TextProps {
  weight?: Weight;
  size?: number;
  tone?: Tone;
  tracking?: number;
}

/** Typographic primitive — maps `weight` → loaded Inter family, `tone` → tier. */
export function AppText({
  weight = 'regular',
  size = typography.size.body,
  tone = 'primary',
  tracking,
  style,
  ...rest
}: AppTextProps): JSX.Element {
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: typography.family[weight],
          fontSize: size,
          color: TONE[tone],
          letterSpacing: tracking,
        },
        style,
      ]}
    />
  );
}

/** Section title with an optional trailing element. */
export function SectionHeader({
  title,
  trailing,
}: {
  title: string;
  trailing?: ReactNode;
}): JSX.Element {
  return (
    <View style={styles.section}>
      <AppText weight="semibold" size={22}>
        {title}
      </AppText>
      {trailing}
    </View>
  );
}

/** Small pill label (persona chip, status). */
export function Badge({
  label,
  icon,
  tone = 'neutral',
}: {
  label: string;
  icon?: ReactNode;
  tone?: 'neutral' | 'gold';
}): JSX.Element {
  return (
    <View style={[styles.badge, tone === 'gold' && styles.badgeGold]}>
      {icon}
      <AppText size={12} weight="medium" tone={tone === 'gold' ? 'accent' : 'secondary'}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    backgroundColor: colors.black[800],
    borderWidth: 1,
    borderColor: colors.border,
  },
  badgeGold: { borderColor: colors.gold[700] },
});
