import { Text, type TextProps } from 'react-native';
import { colors, typography } from '@persona/ui';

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

/**
 * The typographic primitive. RN selects a face by family name (not `fontWeight`),
 * so this maps `weight` → the loaded Inter family and `tone` → a text tier. Every
 * on-screen string goes through here so the type system stays consistent.
 */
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
