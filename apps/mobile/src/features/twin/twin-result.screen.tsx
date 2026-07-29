import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Sparkles } from 'lucide-react-native';
import { AppText, Button, GradientButton, colors, radius, spacing } from '@persona/ui';
import type { CanonicalMeasurement } from '@persona/types';
import { useTwinGeneration } from './use-twin-generation';
import type { TwinStackParamList } from './twin-stack';

type Nav = NativeStackNavigationProp<TwinStackParamList, 'TwinResult'>;

const titleCase = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const ORDER = ['chest', 'waist', 'hip', 'shoulder', 'inseam', 'thigh', 'sleeve', 'neck'];

export function TwinResultScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { state } = useTwinGeneration();
  const ch = state.canonicalHuman;

  if (ch === null) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + spacing.lg }]}>
        <AppText size={20} weight="semibold">
          No twin yet
        </AppText>
        <View style={styles.mt}>
          <Button
            label="Create one"
            variant="ghost"
            onPress={() => navigation.replace('TwinStart')}
          />
        </View>
      </View>
    );
  }

  const measures = Object.entries(ch.estimatedMeasurements).sort(
    ([a], [b]) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99),
  );
  const confPct = Math.round(ch.confidence * 100);

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.lg }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        <AppText size={13} tone="accent" weight="medium" tracking={2}>
          YOUR DIGITAL TWIN
        </AppText>
        <AppText size={30} weight="semibold" style={styles.title}>
          Twin ready
        </AppText>

        <View style={styles.card}>
          <AppText size={12} weight="medium" tone="secondary" tracking={0.5}>
            BODY
          </AppText>
          <AppText size={22} weight="semibold" style={styles.mtx}>
            {Math.round(ch.heightCm)} cm
            {ch.weightKg !== null ? ` · ${Math.round(ch.weightKg)} kg` : ''}
          </AppText>
          <AppText size={13} tone="tertiary">
            {[
              ch.bodyShape.build,
              ch.bodyShape.bmi !== null ? `BMI ${String(ch.bodyShape.bmi)}` : null,
            ]
              .filter(Boolean)
              .join(' · ') || '—'}
          </AppText>
        </View>

        <View style={styles.card}>
          <View style={styles.confHead}>
            <AppText size={12} weight="medium" tone="secondary" tracking={0.5}>
              ESTIMATED MEASUREMENTS
            </AppText>
            <AppText size={13} tone="accent" weight="semibold">
              {confPct}% conf
            </AppText>
          </View>
          {measures.map(([key, m]) => {
            const meas = m as CanonicalMeasurement;
            return (
              <View key={key} style={styles.row}>
                <AppText size={15}>{titleCase(key)}</AppText>
                <AppText size={15} tone="secondary">
                  {Math.round(meas.valueCm)} cm
                </AppText>
              </View>
            );
          })}
          <View style={styles.noteRow}>
            <Sparkles size={14} color={colors.gold[400]} strokeWidth={1.8} />
            <AppText size={12} tone="tertiary" style={styles.note}>
              Estimates from your photos + height — refine with a side photo for better accuracy.
            </AppText>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <GradientButton label="Done" onPress={() => navigation.replace('TwinStart')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  body: { paddingBottom: spacing.xl },
  title: { marginTop: spacing.xs, marginBottom: spacing.md },
  mt: { marginTop: spacing.lg },
  mtx: { marginTop: spacing.xs },
  card: {
    backgroundColor: colors.black[800],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  confHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  note: { flex: 1, lineHeight: 17 },
  footer: { paddingTop: spacing.sm },
});
