import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Briefcase, Compass, Flame, Heart, Minimize2, Sparkles } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { AppText, Button, OptionRow, ProgressStepper, TopBar, colors, spacing } from '@persona/ui';

const GOALS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: 'confident', label: 'More confident', icon: Sparkles },
  { id: 'professional', label: 'More professional', icon: Briefcase },
  { id: 'attractive', label: 'More attractive', icon: Heart },
  { id: 'minimal', label: 'More minimal', icon: Minimize2 },
  { id: 'fashionable', label: 'More fashionable', icon: Flame },
  { id: 'discovering', label: 'Still discovering', icon: Compass },
];

export interface GoalsScreenProps {
  onBack: () => void;
  onNext: (goals: string[]) => void;
}

/** Onboarding · goals (mockup 1/5). Multi-select "what are you trying to become?". */
export function GoalsScreen({ onBack, onNext }: GoalsScreenProps): JSX.Element {
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState<string[]>(['confident']);

  const toggle = (id: string): void =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]));

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <TopBar
        onBack={onBack}
        trailing={
          <AppText tone="secondary" size={14} weight="medium">
            1/5
          </AppText>
        }
      />

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <AppText weight="semibold" size={26} style={styles.title}>
          Let&apos;s get to know you
        </AppText>
        <AppText tone="secondary" size={14} style={styles.sub}>
          We&apos;ll personalize your style just for you.
        </AppText>

        <View style={styles.progress}>
          <ProgressStepper step={1} total={5} />
        </View>

        <AppText weight="semibold" size={17} style={styles.section}>
          What are you trying to become?
        </AppText>
        <AppText tone="tertiary" size={13} style={styles.hint}>
          Choose all that resonate with you.
        </AppText>

        <View style={styles.list}>
          {GOALS.map((g) => (
            <OptionRow
              key={g.id}
              label={g.label}
              icon={g.icon}
              selected={selected.includes(g.id)}
              onPress={() => toggle(g.id)}
            />
          ))}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Button label="Next" onPress={() => onNext(selected)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  body: { paddingBottom: spacing.xl },
  title: { marginTop: spacing.sm },
  sub: { marginTop: spacing.sm },
  progress: { marginTop: spacing.lg, width: 140 },
  section: { marginTop: spacing.xl },
  hint: { marginTop: 6, marginBottom: spacing.md },
  list: { gap: spacing.sm },
  footer: { paddingTop: spacing.sm },
});
