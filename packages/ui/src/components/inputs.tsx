import { StyleSheet, TextInput, View } from 'react-native';
import { Search } from 'lucide-react-native';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { AppText } from './text';

/** Search field with leading icon (mockup collection search). */
export function SearchBar({
  value,
  onChangeText,
  onSubmit,
  placeholder = 'Search',
  autoFocus = false,
}: {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  autoFocus?: boolean;
}): JSX.Element {
  return (
    <View style={styles.search}>
      <Search size={16} color={colors.text.tertiary} strokeWidth={1.5} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={colors.text.tertiary}
        autoFocus={autoFocus}
        returnKeyType="search"
        accessibilityLabel={placeholder}
        style={styles.input}
      />
    </View>
  );
}

/** Labelled text input (edit forms). */
export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
}: {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
}): JSX.Element {
  return (
    <View style={styles.field}>
      {label !== undefined ? (
        <AppText size={12} weight="medium" tone="secondary" tracking={0.5} style={styles.label}>
          {label}
        </AppText>
      ) : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.text.tertiary}
        accessibilityLabel={label ?? placeholder}
        style={styles.fieldInput}
      />
    </View>
  );
}

const baseInput = {
  color: colors.text.primary,
  fontSize: 15,
  fontFamily: typography.family.regular,
  padding: 0,
};

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.black[800],
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 44,
  },
  input: { ...baseInput, flex: 1 },
  field: { gap: 6 },
  label: { textTransform: 'uppercase' },
  fieldInput: {
    ...baseInput,
    height: 48,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.black[800],
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
});
