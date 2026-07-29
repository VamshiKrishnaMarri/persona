import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Check, RefreshCw } from 'lucide-react-native';
import { AppText, Button, ErrorState, colors, spacing } from '@persona/ui';
import { TWIN_STAGE_LABELS, type TwinStage } from '@persona/types';
import { useTwinGeneration } from './use-twin-generation';
import type { TwinStackParamList } from './twin-stack';

type Nav = NativeStackNavigationProp<TwinStackParamList, 'TwinProgress'>;

/** The visible pipeline stages, in order (queued/ready/failed are phases, not rows). */
const DISPLAY_STAGES: readonly TwinStage[] = [
  'validating',
  'segmenting',
  'human_parsing',
  'pose_estimation',
  'depth_estimation',
  'body_reconstruction',
  'rigging',
  'exporting',
];

type RowStatus = 'done' | 'active' | 'pending';

function rowStatus(current: TwinStage | null, phase: string, index: number): RowStatus {
  if (phase === 'completed') return 'done';
  if (current === null || current === 'queued') return 'pending';
  const currentIndex = DISPLAY_STAGES.indexOf(current);
  if (currentIndex === -1) return 'pending';
  if (index < currentIndex) return 'done';
  if (index === currentIndex) return 'active';
  return 'pending';
}

export function TwinProgressScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { state, cancel } = useTwinGeneration();

  // On completion, move to the result.
  useEffect(() => {
    if (state.phase === 'completed') navigation.replace('TwinResult');
  }, [state.phase, navigation]);

  if (state.phase === 'failed') {
    return (
      <View style={[styles.root, styles.center, { paddingTop: insets.top }]}>
        <ErrorState
          title="We couldn't finish your twin"
          message={state.failureReason ?? 'Please try again.'}
          onRetry={() => navigation.replace('TwinStart')}
        />
      </View>
    );
  }

  if (state.phase === 'cancelled') {
    return (
      <View style={[styles.root, styles.center, { paddingTop: insets.top }]}>
        <AppText size={20} weight="semibold">
          Generation cancelled
        </AppText>
        <AppText tone="secondary" size={14} style={styles.centerNote}>
          You can start again whenever you&apos;re ready.
        </AppText>
        <View style={styles.startOver}>
          <Button
            label="Start over"
            variant="ghost"
            onPress={() => navigation.replace('TwinStart')}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.lg }]}>
      <AppText size={13} tone="accent" weight="medium" tracking={2}>
        BUILDING YOUR TWIN
      </AppText>
      <AppText size={28} weight="semibold" style={styles.title}>
        {state.phase === 'queued' ? 'Queued…' : 'Working on it'}
      </AppText>

      {state.phase === 'retrying' ? (
        <View style={styles.retry}>
          <RefreshCw size={15} color={colors.gold[400]} />
          <AppText size={13} tone="secondary">
            Reconnecting…
          </AppText>
        </View>
      ) : (
        <AppText size={14} tone="secondary" style={styles.sub}>
          This can take a few minutes. You can leave and come back — we&apos;ll keep going.
        </AppText>
      )}

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(state.pct, 3)}%` }]} />
      </View>

      <View style={styles.stages}>
        {DISPLAY_STAGES.map((stage, i) => {
          const status = rowStatus(state.stage, state.phase, i);
          return (
            <View key={stage} style={styles.stageRow}>
              <View
                style={[
                  styles.dot,
                  status === 'done'
                    ? styles.dotDone
                    : status === 'active'
                      ? styles.dotActive
                      : null,
                ]}
              >
                {status === 'done' ? (
                  <Check size={13} color={colors.text.onLight} strokeWidth={3} />
                ) : status === 'active' ? (
                  <ActivityIndicator size="small" color={colors.gold[400]} />
                ) : null}
              </View>
              <AppText
                size={15}
                weight={status === 'active' ? 'semibold' : 'regular'}
                tone={status === 'pending' ? 'tertiary' : 'primary'}
              >
                {TWIN_STAGE_LABELS[stage]}
              </AppText>
            </View>
          );
        })}
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Button label="Cancel" variant="ghost" onPress={() => cancel()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerNote: { marginTop: spacing.xs, textAlign: 'center' },
  startOver: { marginTop: spacing.lg },
  title: { marginTop: spacing.xs },
  sub: { marginTop: spacing.sm, lineHeight: 20 },
  retry: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.black[700],
    overflow: 'hidden',
    marginTop: spacing.lg,
  },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.gold[400] },
  stages: { marginTop: spacing.xl, gap: spacing.md, flex: 1 },
  stageRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.black[800],
  },
  dotActive: { borderColor: colors.gold[400] },
  dotDone: { backgroundColor: colors.gold[400], borderColor: colors.gold[400] },
  footer: { paddingTop: spacing.sm },
});
