import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, ChevronLeft, Minus, TriangleAlert } from 'lucide-react-native';
import { AppText, GradientButton, IconButton, colors, radius, spacing } from '@persona/ui';
import { FIT_STYLES, MEASUREMENT_LABELS, type FitStyle, type SizeFit } from '@persona/types';
import { useRecommendForFit, useSaveRecommendation } from './api/queries';
import { monogramOf } from './components/brand-card';
import type { SizingStackParamList } from './sizing-stack';

type Nav = NativeStackNavigationProp<SizingStackParamList, 'Recommendation'>;

const FIT_COLOR: Record<SizeFit, string> = {
  ideal: colors.gold[400],
  snug: '#E0A458',
  tight: '#D9756B',
  relaxed: colors.text.secondary,
  loose: colors.text.tertiary,
};

const fitIcon = (fit: SizeFit): JSX.Element => {
  const color = FIT_COLOR[fit];
  if (fit === 'ideal') return <Check size={16} color={color} strokeWidth={2.5} />;
  if (fit === 'tight') return <TriangleAlert size={16} color={color} strokeWidth={2} />;
  return <Minus size={16} color={color} strokeWidth={2} />;
};

const confidenceLabel = (c: number): string =>
  c >= 0.8 ? 'High confidence' : c >= 0.5 ? 'Good confidence' : 'Rough estimate';

const titleCase = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Deterministic accent fallback when the brand didn't supply one. */
function hashAccent(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) % 360;
  return `hsl(${hash}, 42%, 42%)`;
}

/** The payoff: brand, recommended size, confidence, fit selector, and why. */
export function RecommendationScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const params = useRoute<RouteProp<SizingStackParamList, 'Recommendation'>>().params;
  const { chartId, chartName, measurements } = params;

  const brandName =
    params.brandName ?? ((chartName.split('—')[0] ?? chartName).trim() || chartName);
  const accent = params.accentColor ?? hashAccent(brandName);

  const [rec, setRec] = useState(params.recommendation);
  const [fit, setFit] = useState<FitStyle>(params.recommendation.fit);
  const refit = useRecommendForFit();
  const save = useSaveRecommendation();
  const [saved, setSaved] = useState(false);

  // Entrance animation for the hero.
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 420, useNativeDriver: true }).start();
  }, [anim]);

  const pct = Math.round(rec.confidence * 100);

  const chooseFit = (next: FitStyle): void => {
    if (next === fit || refit.isPending) return;
    setFit(next);
    setSaved(false);
    refit.mutate({ chartId, measurements, fit: next }, { onSuccess: (r) => setRec(r) });
  };

  const onSave = (): void => {
    if (rec.recommendedSize === null) return;
    save.mutate(
      {
        chartId,
        chartName,
        size: rec.recommendedSize,
        fit,
        confidence: rec.confidence,
      },
      { onSuccess: () => setSaved(true) },
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.backRow}>
        <IconButton icon={ChevronLeft} label="Back" onPress={() => navigation.goBack()} />
        <View style={[styles.monogram, { backgroundColor: accent }]}>
          <AppText size={13} weight="semibold">
            {monogramOf(brandName)}
          </AppText>
        </View>
        <View style={styles.brandText}>
          <AppText size={15} weight="medium">
            {brandName}
          </AppText>
          {params.fitPhilosophy !== undefined ? (
            <AppText tone="tertiary" size={12} numberOfLines={1}>
              {params.fitPhilosophy}
            </AppText>
          ) : null}
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        <Animated.View
          style={{
            opacity: anim,
            transform: [
              { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
            ],
          }}
        >
          <LinearGradient
            colors={['#2A2418', '#15130E']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.hero, refit.isPending ? styles.dim : null]}
          >
            <AppText tone="secondary" size={13} tracking={1}>
              YOUR SIZE
            </AppText>
            <AppText weight="semibold" style={styles.size}>
              {rec.recommendedSize ?? '—'}
            </AppText>
            {rec.alternateSize !== undefined ? (
              <AppText tone="secondary" size={14}>
                or size {rec.alternateSize}
              </AppText>
            ) : null}
          </LinearGradient>
        </Animated.View>

        <View style={styles.fitRow}>
          {FIT_STYLES.map((f) => {
            const active = f === fit;
            return (
              <Pressable
                key={f}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => chooseFit(f)}
                style={[styles.fitChip, active ? styles.fitChipActive : null]}
              >
                <AppText
                  size={14}
                  weight={active ? 'semibold' : 'regular'}
                  tone={active ? 'primary' : 'secondary'}
                >
                  {titleCase(f)}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.card}>
          <View style={styles.confHead}>
            <AppText size={14} weight="medium">
              {confidenceLabel(rec.confidence)}
            </AppText>
            <AppText tone="accent" size={14} weight="semibold">
              {pct}%
            </AppText>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.max(pct, 4)}%` }]} />
          </View>
          <AppText size={15} style={styles.explanation}>
            {rec.explanation}
          </AppText>
        </View>

        {rec.fitNotes.length > 0 ? (
          <View style={styles.card}>
            <AppText size={12} weight="medium" tone="secondary" tracking={0.5} style={styles.head}>
              HOW IT FITS
            </AppText>
            {rec.fitNotes.map((note) => (
              <View key={note.key} style={styles.note}>
                {fitIcon(note.fit)}
                <AppText size={14} style={styles.noteText}>
                  {note.message}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}

        {measurements.length > 0 ? (
          <View style={styles.card}>
            <AppText size={12} weight="medium" tone="secondary" tracking={0.5} style={styles.head}>
              BASED ON
            </AppText>
            <View style={styles.summaryWrap}>
              {measurements.map((m) => (
                <View key={m.key} style={styles.summaryChip}>
                  <AppText size={13} tone="secondary">
                    {titleCase(MEASUREMENT_LABELS[m.key])} {Math.round(m.value)}cm
                  </AppText>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <GradientButton
          label={
            saved ? 'Saved to your profile ✓' : save.isPending ? 'Saving…' : 'Save to my profile'
          }
          onPress={onSave}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  monogram: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: { flex: 1 },
  body: { gap: spacing.md, paddingBottom: spacing.lg },
  hero: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing['2xl'],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dim: { opacity: 0.5 },
  size: { fontSize: 72, lineHeight: 80, color: colors.gold[400] },
  fitRow: { flexDirection: 'row', gap: spacing.sm },
  fitChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.black[800],
  },
  fitChipActive: { borderColor: colors.gold[400], backgroundColor: colors.black[700] },
  card: {
    backgroundColor: colors.black[800],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  confHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.black[700], overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.gold[400] },
  explanation: { marginTop: spacing.xs, lineHeight: 22 },
  head: { marginBottom: spacing.xs },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  noteText: { flex: 1 },
  summaryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  summaryChip: {
    backgroundColor: colors.black[700],
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  footer: { paddingTop: spacing.sm },
});
