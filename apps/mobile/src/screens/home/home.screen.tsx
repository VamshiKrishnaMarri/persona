import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Check, Heart, Menu } from 'lucide-react-native';
import { colors, radius, spacing } from '@persona/ui';
import { AppText, Button, GradientButton, ImagePlaceholder } from '../../components/ui';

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
 * Home — Persona's primary conversation with the user (roadmap adjustment): a
 * single hero recommendation ("Today's Persona") with clear actions, not a
 * dashboard of cards. Recommendation data is wired to Persona Core in a later
 * sprint; here the hero layout + actions are faithful with placeholder content.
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
          <Menu size={22} color={colors.text.secondary} strokeWidth={1.5} />
          <View style={styles.greeting}>
            <AppText weight="semibold" size={17}>
              {GREETING()}
            </AppText>
            <AppText tone="tertiary" size={12}>
              {TODAY()}
            </AppText>
          </View>
          <Bell size={22} color={colors.text.secondary} strokeWidth={1.5} />
        </View>

        <View style={styles.personaRow}>
          <AppText weight="semibold" size={22}>
            Today&apos;s Persona
          </AppText>
          <View style={styles.chip}>
            <AppText tone="accent" size={11}>
              ✦
            </AppText>
            <AppText size={12} weight="medium" tone="secondary">
              Minimal Professional
            </AppText>
          </View>
        </View>

        <View style={styles.hero}>
          <ImagePlaceholder label="Today's outfit" style={styles.heroImg} />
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
        </View>

        <AppText weight="semibold" size={15} style={styles.whyTitle}>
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
  personaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chip: {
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
  hero: { borderRadius: radius.lg, overflow: 'hidden' },
  heroImg: { width: '100%', aspectRatio: 0.82, borderRadius: radius.lg },
  save: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11,11,13,0.55)',
  },
  whyTitle: { marginBottom: -spacing.sm },
  reasons: { gap: spacing.sm },
  reason: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  reasonText: { flex: 1 },
  actions: { gap: spacing.md },
});
