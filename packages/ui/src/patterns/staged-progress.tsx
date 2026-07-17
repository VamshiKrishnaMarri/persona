import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { colors, motion, spacing } from '../theme/tokens';
import { AppText } from '../components/text';

export interface StagedProgressProps {
  /** Ordered stage labels. */
  stages: string[];
  /** Index of the currently-running stage. */
  activeIndex: number;
  /** When true, every stage reads as complete. */
  done?: boolean;
}

/**
 * Staged-progress indicator (ADR 0011, deviation #3): the analysis pipeline
 * stages advance as an ordered stepper — completed stages tick, the active one
 * pulses — instead of a generic spinner. Controlled: the caller advances
 * `activeIndex` and sets `done`. Reusable across any staged async task.
 */
export function StagedProgress({
  stages,
  activeIndex,
  done = false,
}: StagedProgressProps): JSX.Element {
  return (
    <View
      style={styles.list}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: stages.length, now: done ? stages.length : activeIndex }}
    >
      {stages.map((label, i) => (
        <Stage
          key={label}
          label={label}
          completed={done || i < activeIndex}
          active={!done && i === activeIndex}
        />
      ))}
    </View>
  );
}

function Stage({
  label,
  completed,
  active,
}: {
  label: string;
  completed: boolean;
  active: boolean;
}): JSX.Element {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!active) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.3,
          duration: motion.duration.slow,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: motion.duration.slow,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, pulse]);

  return (
    <View style={styles.row}>
      <View style={[styles.dot, completed && styles.dotDone, active && styles.dotActive]}>
        {completed ? (
          <Check size={12} color={colors.text.onLight} strokeWidth={3} />
        ) : active ? (
          <Animated.View style={[styles.pulseDot, { opacity: pulse }]} />
        ) : null}
      </View>
      <AppText
        size={14}
        weight={completed || active ? 'medium' : 'regular'}
        tone={completed || active ? 'primary' : 'tertiary'}
      >
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDone: { backgroundColor: colors.gold[400], borderColor: colors.gold[400] },
  dotActive: { borderColor: colors.gold[500] },
  pulseDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold[400] },
});
