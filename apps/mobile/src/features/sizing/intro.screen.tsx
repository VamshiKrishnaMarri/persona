import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ruler } from 'lucide-react-native';
import { AppText, GradientButton, colors, radius, spacing } from '@persona/ui';
import type { SizingStackParamList } from './sizing-stack';

type Nav = NativeStackNavigationProp<SizingStackParamList, 'SizingIntro'>;

const STEPS = [
  {
    n: '1',
    title: 'Build your body profile',
    body: 'Enter your measurements once — or let AI read them from two photos.',
  },
  {
    n: '2',
    title: 'Pick any brand',
    body: 'Every brand sizes differently. Persona knows how each one fits.',
  },
  {
    n: '3',
    title: 'Get your size — and why',
    body: 'A confident recommendation with a plain-English explanation.',
  },
];

// The cross-brand punchline, previewed: one body, three different sizes.
const TEASER = [
  { mono: 'VO', size: 'S', accent: '#7C5CFF' },
  { mono: 'AP', size: 'L', accent: '#12B39B' },
  { mono: 'MA', size: 'M', accent: '#C6A15B' },
];

/** Guided first-run: frame the problem and the value, then start the flow. */
export function SizingIntroScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.md }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        <View style={styles.badge}>
          <Ruler size={18} color={colors.gold[400]} />
          <AppText size={12} weight="medium" tone="accent" tracking={0.5}>
            PERSONA FIT
          </AppText>
        </View>

        <AppText weight="semibold" size={30} style={styles.headline}>
          Imagine you&apos;re shopping online.
        </AppText>
        <AppText tone="secondary" size={16} style={styles.lede}>
          Every brand fits differently — the same “Medium” can be snug at one label and loose at
          another. Guesswork drives most returns.
        </AppText>

        <View style={styles.teaser}>
          <AppText tone="tertiary" size={12} weight="medium" tracking={0.5}>
            ONE BODY, THREE BRANDS
          </AppText>
          <View style={styles.teaserRow}>
            {TEASER.map((t) => (
              <View key={t.mono} style={styles.teaserItem}>
                <View style={[styles.mono, { backgroundColor: t.accent }]}>
                  <AppText size={13} weight="semibold">
                    {t.mono}
                  </AppText>
                </View>
                <AppText size={20} weight="semibold" style={styles.teaserSize}>
                  {t.size}
                </AppText>
              </View>
            ))}
          </View>
          <AppText tone="secondary" size={13}>
            Same measurements. Persona recommends the right size at each brand.
          </AppText>
        </View>

        <View style={styles.steps}>
          {STEPS.map((s) => (
            <View key={s.n} style={styles.step}>
              <View style={styles.stepNum}>
                <AppText size={14} weight="semibold" tone="accent">
                  {s.n}
                </AppText>
              </View>
              <View style={styles.stepText}>
                <AppText size={16} weight="semibold">
                  {s.title}
                </AppText>
                <AppText tone="secondary" size={14}>
                  {s.body}
                </AppText>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <GradientButton label="Find my size" onPress={() => navigation.navigate('Measurements')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  body: { paddingBottom: spacing.lg, gap: spacing.md },
  badge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  headline: { marginTop: spacing.sm },
  lede: { lineHeight: 23 },
  teaser: {
    gap: spacing.sm,
    backgroundColor: colors.black[800],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginTop: spacing.sm,
  },
  teaserRow: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: spacing.sm },
  teaserItem: { alignItems: 'center', gap: spacing.xs },
  mono: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  teaserSize: { color: colors.gold[400] },
  steps: { gap: spacing.md, marginTop: spacing.sm },
  step: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepNum: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.gold[400],
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { flex: 1, gap: 2 },
  footer: { paddingTop: spacing.sm },
});
