import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, ChevronLeft, Minus, TriangleAlert } from 'lucide-react-native';
import { AppText, Button, IconButton, colors, radius, spacing } from '@persona/ui';
import type { SizeFit } from '@persona/types';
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
  c >= 0.8 ? 'High confidence' : c >= 0.5 ? 'Good confidence' : 'Low confidence';

/** The payoff: recommended size, how confident we are, and why (fit notes). */
export function RecommendationScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { recommendation: rec, chartName } =
    useRoute<RouteProp<SizingStackParamList, 'Recommendation'>>().params;

  const pct = Math.round(rec.confidence * 100);

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.backRow}>
        <IconButton icon={ChevronLeft} label="Back" onPress={() => navigation.goBack()} />
        <AppText tone="secondary" size={14}>
          {chartName}
        </AppText>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        {rec.recommendedSize === null ? (
          <View style={styles.hero}>
            <AppText weight="semibold" size={20}>
              No recommendation yet
            </AppText>
            <AppText tone="secondary" size={14} style={styles.center}>
              {rec.summary}
            </AppText>
          </View>
        ) : (
          <>
            <LinearGradient
              colors={['#2A2418', '#15130E']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.hero}
            >
              <AppText tone="secondary" size={13} tracking={1}>
                YOUR SIZE
              </AppText>
              <AppText weight="semibold" style={styles.size}>
                {rec.recommendedSize}
              </AppText>
              {rec.alternateSize !== undefined ? (
                <AppText tone="secondary" size={14}>
                  or size {rec.alternateSize}
                </AppText>
              ) : null}
            </LinearGradient>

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
              <AppText tone="secondary" size={14} style={styles.summary}>
                {rec.summary}
              </AppText>
            </View>

            {rec.fitNotes.length > 0 ? (
              <View style={styles.card}>
                <AppText
                  size={12}
                  weight="medium"
                  tone="secondary"
                  tracking={0.5}
                  style={styles.notesHead}
                >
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
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Button label="Adjust measurements" variant="ghost" onPress={() => navigation.goBack()} />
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
  body: { gap: spacing.md, paddingBottom: spacing.lg },
  hero: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing['2xl'],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  size: { fontSize: 72, lineHeight: 80, color: colors.gold[400] },
  center: { textAlign: 'center' },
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
  summary: { marginTop: spacing.xs },
  notesHead: { marginBottom: spacing.xs },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  noteText: { flex: 1 },
  footer: { paddingTop: spacing.sm },
});
