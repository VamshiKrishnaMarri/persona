import { StyleSheet, View, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radius } from '@persona/ui';
import { AppText } from './text';

/**
 * Curated Persona-style placeholder for imagery (approved in lieu of generic
 * stock): a warm dark gradient panel, not a grey box. Used where garment /
 * outfit photography lands, so layout and mood are faithful before the real
 * image set arrives (Design Review 0001, §4).
 */
export function ImagePlaceholder({
  label,
  style,
  rounded = radius.lg,
}: {
  label?: string;
  style?: ViewStyle;
  rounded?: number;
}): JSX.Element {
  return (
    <LinearGradient
      colors={['#1C1A18', '#141210', '#0E0D0C']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.base, { borderRadius: rounded }, style]}
    >
      <View style={[styles.sheen, { borderRadius: rounded }]} pointerEvents="none" />
      {label ? (
        <AppText tone="tertiary" size={12} weight="medium" tracking={1} style={styles.label}>
          {label}
        </AppText>
      ) : null}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  sheen: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: { margin: 14, textTransform: 'uppercase' },
});
