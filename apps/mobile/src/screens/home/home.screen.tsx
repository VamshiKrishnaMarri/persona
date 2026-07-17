import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Check, Heart, Menu } from 'lucide-react-native';
import {
  AppText,
  Badge,
  Button,
  GradientButton,
  HeroCard,
  IconButton,
  SectionHeader,
  colors,
  spacing,
} from '@persona/ui';

const GREETING = (): string => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};
const TODAY = (): string =>
  new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

// Placeholder rationale — the recommendation engine (a later sprint) supplies
// the real persona, outfit, and reasons. Layout is faithful; data is illustrative.
const REASONS = [
  'Fits your minimal, professional style',
  'Easy to wear for a full day',
  'A fresh pairing you haven’t tried lately',
];

/**
 * Home — Persona's primary conversation (roadmap adjustment): a single hero
 * recommendation with clear actions, not a dashboard. Composed entirely from
 * `@persona/ui`. Recommendation data is wired to Persona Core in a later sprint.
 */
export function HomeScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const [saved, setSaved] = useState(false);

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingTop: insets.top + spacing.sm, paddingBottom: spacing['2xl'] },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <IconButton icon={Menu} label="Menu" />
          <View style={styles.greeting}>
            <AppText weight="semibold" size={17}>
              {GREETING()}
            </AppText>
            <AppText tone="tertiary" size={12}>
              {TODAY()}
            </AppText>
          </View>
          <IconButton icon={Bell} label="Notifications" />
        </View>

        <SectionHeader
          title="Today's Persona"
          trailing={
            <Badge
              label="Minimal Professional"
              tone="gold"
              icon={
                <AppText tone="accent" size={11}>
                  ✦
                </AppText>
              }
            />
          }
        />

        <HeroCard
          label="Today's outfit"
          overlay={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={saved ? 'Remove from saved' : 'Save look'}
              onPress={() => setSaved((s) => !s)}
              style={styles.save}
            >
              <Heart
                size={20}
                color={saved ? colors.gold[400] : colors.text.primary}
                fill={saved ? colors.gold[400] : 'transparent'}
                strokeWidth={1.5}
              />
            </Pressable>
          }
        />

        <AppText weight="semibold" size={15}>
          Why this works
        </AppText>
        <View style={styles.reasons}>
          {REASONS.map((r) => (
            <View key={r} style={styles.reason}>
              <Check size={16} color={colors.gold[400]} strokeWidth={2} />
              <AppText tone="secondary" size={14} style={styles.reasonText}>
                {r}
              </AppText>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <Button label="Suggest another" variant="ghost" />
          <GradientButton label="Looks good" />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900] },
  body: { paddingHorizontal: spacing.lg, gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  greeting: { alignItems: 'center' },
  save: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11,11,13,0.55)',
  },
  reasons: { gap: spacing.sm },
  reason: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  reasonText: { flex: 1 },
  actions: { gap: spacing.md },
});
