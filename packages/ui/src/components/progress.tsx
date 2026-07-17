import { StyleSheet, View } from 'react-native';
import { colors } from '../theme/tokens';

/** Segmented step progress (onboarding "n/total"; analysis stages). */
export function ProgressStepper({ step, total }: { step: number; total: number }): JSX.Element {
  return (
    <View
      style={styles.row}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: step }}
    >
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.segment, i < step && styles.segmentOn]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  segment: { flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.black[600] },
  segmentOn: { backgroundColor: colors.ivory[100] },
});
