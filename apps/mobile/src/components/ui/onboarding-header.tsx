import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { colors } from '@persona/ui';
import { AppText } from './text';

/** Onboarding top bar: back affordance + "n/total" step counter (mockups 1–3/5). */
export function OnboardingHeader({
  step,
  total,
  onBack,
}: {
  step: number;
  total: number;
  onBack?: () => void;
}): JSX.Element {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={12}
        onPress={onBack}
      >
        <ChevronLeft size={24} color={colors.text.primary} strokeWidth={1.5} />
      </Pressable>
      <AppText tone="secondary" size={14} weight="medium">
        {step}/{total}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
  },
});
