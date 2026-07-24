import { StyleSheet, TextInput, View } from 'react-native';
import { AppText, colors, radius, spacing } from '@persona/ui';

/**
 * A labelled numeric input for a single measurement, with a unit suffix. Empty
 * string ⇒ "not provided" (the engine simply ignores missing measurements).
 */
export function MeasurementField({
  label,
  value,
  onChange,
  suffix = 'cm',
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  suffix?: string;
  placeholder?: string;
}): JSX.Element {
  return (
    <View style={styles.row}>
      <AppText size={15} style={styles.label}>
        {label}
      </AppText>
      <View style={styles.inputWrap}>
        <TextInput
          value={value}
          onChangeText={(t) => onChange(t.replace(/[^0-9.]/g, ''))}
          keyboardType="decimal-pad"
          inputMode="decimal"
          placeholder={placeholder ?? '—'}
          placeholderTextColor={colors.text.tertiary}
          accessibilityLabel={label}
          style={styles.input}
        />
        <AppText tone="tertiary" size={13}>
          {suffix}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  label: { flex: 1 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.black[800],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    minWidth: 110,
  },
  input: {
    flex: 1,
    color: colors.text.primary,
    fontSize: 16,
    paddingVertical: spacing.sm,
    textAlign: 'right',
  },
});
