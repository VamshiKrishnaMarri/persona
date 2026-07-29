import { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, Lightbulb, Sparkles } from 'lucide-react-native';
import { AppText, Button, ErrorState, IconButton, colors, radius, spacing } from '@persona/ui';
import { ADVISOR_MODE_LABELS, type AdviceRequest, type WardrobeInsight } from '@persona/types';
import { useAdvice } from './api/queries';
import { OutfitCard } from './components/outfit-card';
import { StylingLoader } from './components/styling-loader';
import type { StylistStackParamList } from './stylist-stack';

type Nav = NativeStackNavigationProp<StylistStackParamList, 'Outfits'>;

/** Wardrobe-gap intelligence — the advisor's read of what's missing or thin. */
function InsightsCard({ insights }: { insights: readonly WardrobeInsight[] }): JSX.Element {
  return (
    <View style={styles.insights}>
      <View style={styles.insightsHead}>
        <Lightbulb size={16} color={colors.gold[400]} strokeWidth={1.8} />
        <AppText size={12} weight="medium" tone="secondary" tracking={0.8}>
          WARDROBE NOTES
        </AppText>
      </View>
      {insights.map((ins, i) => (
        <View key={String(i)} style={styles.insightRow}>
          <AppText size={14} style={styles.insightObs}>
            {ins.observation}
          </AppText>
          {ins.suggestion !== null ? (
            <AppText size={13} tone="accent" style={styles.insightSug}>
              {ins.suggestion}
            </AppText>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/**
 * Outfits — the advisor's curated answer. Shows its reading of the intent, the
 * looks (owned pieces + anything worth acquiring), and wardrobe insights. "Not
 * for me" remembers rejected looks for the session and restyles around them, so
 * it feels like a conversation with a stylist — never a dead end.
 */
export function OutfitsScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const base = useRoute<RouteProp<StylistStackParamList, 'Outfits'>>().params.request;

  const [avoid, setAvoid] = useState<string[]>([]);
  const request: AdviceRequest = avoid.length > 0 ? { ...base, avoid } : base;
  const query = useAdvice(request);

  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (query.isSuccess) {
      fade.setValue(0);
      Animated.timing(fade, { toValue: 1, duration: 420, useNativeDriver: true }).start();
    }
  }, [query.isSuccess, fade]);

  const reject = (title: string): void =>
    setAvoid((prev) => (prev.includes(title) ? prev : [...prev, title]));

  const data = query.data;

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label="Back" onPress={() => navigation.goBack()} />
        <View style={styles.headerText}>
          <AppText size={20} weight="semibold">
            Your looks
          </AppText>
          {data !== undefined ? (
            <AppText size={12} tone="tertiary" numberOfLines={1}>
              {ADVISOR_MODE_LABELS[data.mode]}
              {avoid.length > 0 ? ` · avoiding ${String(avoid.length)}` : ''}
            </AppText>
          ) : null}
        </View>
      </View>

      {query.isLoading ? (
        <StylingLoader />
      ) : query.isError ? (
        <View style={styles.center}>
          <ErrorState
            title="The stylist got stuck"
            message="Couldn't put looks together just now. Give it another try."
            onRetry={() => void query.refetch()}
          />
        </View>
      ) : data !== undefined ? (
        <Animated.View style={[styles.fill, { opacity: fade }]}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
            {data.intent !== '' ? (
              <View style={styles.intentCard}>
                <View style={styles.intentHead}>
                  <Sparkles size={15} color={colors.gold[400]} strokeWidth={1.8} />
                  <AppText size={11} weight="medium" tone="tertiary" tracking={1}>
                    HOW I&apos;M READING IT
                  </AppText>
                </View>
                <AppText size={15} style={styles.intentText}>
                  {data.intent}
                </AppText>
              </View>
            ) : null}

            {data.notice !== null ? (
              <View style={styles.notice}>
                <AppText size={13} tone="secondary" style={styles.noticeText}>
                  {data.notice}
                </AppText>
              </View>
            ) : null}

            {data.outfits.map((outfit, i) => (
              <OutfitCard
                key={`${outfit.title}-${String(i)}`}
                outfit={outfit}
                index={i}
                onReject={() => reject(outfit.title)}
              />
            ))}

            {data.insights.length > 0 ? <InsightsCard insights={data.insights} /> : null}

            <View style={styles.again}>
              <Button label="Start over" variant="ghost" onPress={() => navigation.goBack()} />
            </View>
          </ScrollView>
        </Animated.View>
      ) : (
        <StylingLoader />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  headerText: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { gap: spacing.md, paddingBottom: spacing.xl },
  intentCard: {
    backgroundColor: colors.black[800],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  intentHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  intentText: { lineHeight: 22 },
  notice: {
    backgroundColor: colors.black[800],
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  noticeText: { lineHeight: 18 },
  insights: {
    backgroundColor: colors.black[800],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  insightsHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  insightRow: { gap: 2 },
  insightObs: { lineHeight: 20 },
  insightSug: { lineHeight: 18 },
  again: { marginTop: spacing.sm, alignItems: 'center' },
});
