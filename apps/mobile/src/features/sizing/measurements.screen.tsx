import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, Ruler } from 'lucide-react-native';
import { AppText, Button, GradientButton, IconButton, colors, radius, spacing } from '@persona/ui';
import { MEASUREMENT_LABELS, type Measurement, type MeasurementKey } from '@persona/types';
import { MeasurementField } from './components/measurement-field';
import { BrandCard } from './components/brand-card';
import { useBodyProfile, useSaveAndRecommend, useSizeCharts } from './api/queries';
import type { SizingStackParamList } from './sizing-stack';

type Nav = NativeStackNavigationProp<SizingStackParamList, 'Measurements'>;

/** Measurement keys the form collects, in display order. */
const FIELD_KEYS: MeasurementKey[] = ['chest', 'waist', 'hip', 'inseam', 'shoulder'];

const titleCase = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const num = (s: string): number | undefined => {
  const n = Number(s);
  return s.trim() !== '' && Number.isFinite(n) && n > 0 ? n : undefined;
};

/** Body Profile + manual measurements → the input side of the sizing demo. */
export function MeasurementsScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const charts = useSizeCharts();
  const profile = useBodyProfile();
  const saveAndRecommend = useSaveAndRecommend();

  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [fields, setFields] = useState<Record<MeasurementKey, string>>({
    chest: '',
    waist: '',
    hip: '',
    inseam: '',
    shoulder: '',
    sleeve: '',
    neck: '',
    thigh: '',
  });
  const [chartId, setChartId] = useState<string | undefined>(undefined);

  // Prefill from the saved profile once it loads.
  useEffect(() => {
    const p = profile.data;
    if (p === undefined) return;
    if (p.heightCm !== undefined) setHeight(String(p.heightCm));
    if (p.weightKg !== undefined) setWeight(String(p.weightKg));
    setFields((prev) => {
      const next = { ...prev };
      for (const m of p.measurements) next[m.key] = String(m.value);
      return next;
    });
  }, [profile.data]);

  // Default to the first chart once charts load.
  useEffect(() => {
    if (chartId === undefined && charts.data && charts.data.length > 0) {
      setChartId(charts.data[0]?.id);
    }
  }, [charts.data, chartId]);

  const setField = (key: MeasurementKey, v: string): void =>
    setFields((prev) => ({ ...prev, [key]: v }));

  const selectedChart = charts.data?.find((c) => c.id === chartId);
  const hasAnyMeasurement = FIELD_KEYS.some((k) => num(fields[k]) !== undefined);
  const canSubmit = chartId !== undefined && hasAnyMeasurement && !saveAndRecommend.isPending;

  const onSubmit = (): void => {
    if (chartId === undefined) return;
    const measurements: Measurement[] = FIELD_KEYS.map((key) => ({ key, value: num(fields[key]) }))
      .filter((m): m is { key: MeasurementKey; value: number } => m.value !== undefined)
      .map((m) => ({ key: m.key, value: m.value, source: 'manual' }));

    const input = {
      ...(num(height) !== undefined ? { heightCm: num(height) } : {}),
      ...(num(weight) !== undefined ? { weightKg: num(weight) } : {}),
      measurements,
    };

    saveAndRecommend.mutate(
      { chartId, input },
      {
        onSuccess: (recommendation) =>
          navigation.navigate('Recommendation', {
            recommendation,
            chartId,
            chartName: selectedChart?.name ?? 'Size chart',
            ...(selectedChart?.brandName !== undefined
              ? { brandName: selectedChart.brandName }
              : {}),
            ...(selectedChart?.accentColor !== undefined
              ? { accentColor: selectedChart.accentColor }
              : {}),
            ...(selectedChart?.fitPhilosophy !== undefined
              ? { fitPhilosophy: selectedChart.fitPhilosophy }
              : {}),
            measurements,
          }),
      },
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <IconButton icon={ChevronLeft} label="Back" onPress={() => navigation.goBack()} />
          <Ruler size={22} color={colors.gold[400]} />
          <AppText weight="semibold" size={24}>
            Find your size
          </AppText>
        </View>
        <AppText tone="secondary" size={14}>
          Enter your measurements once — Persona finds your size at any brand.
        </AppText>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        <AppText size={12} weight="medium" tone="secondary" tracking={0.5}>
          CHOOSE A BRAND
        </AppText>
        <View style={styles.brandList}>
          {charts.isLoading ? (
            <AppText tone="tertiary" size={14}>
              Loading brands…
            </AppText>
          ) : (charts.data ?? []).length === 0 ? (
            <AppText tone="tertiary" size={14}>
              No brands available yet.
            </AppText>
          ) : (
            (charts.data ?? []).map((c) => (
              <BrandCard
                key={c.id}
                name={c.brandName ?? c.name}
                philosophy={c.fitPhilosophy ?? `${titleCase(c.garmentCategory)} sizing`}
                accent={c.accentColor ?? colors.gold[500]}
                selected={c.id === chartId}
                onPress={() => setChartId(c.id)}
              />
            ))
          )}
        </View>

        <View style={styles.card}>
          <AppText
            size={12}
            weight="medium"
            tone="secondary"
            tracking={0.5}
            style={styles.cardHead}
          >
            ABOUT YOU
          </AppText>
          <MeasurementField label="Height" value={height} onChange={setHeight} />
          <MeasurementField label="Weight" value={weight} onChange={setWeight} suffix="kg" />
        </View>

        <View style={styles.card}>
          <AppText
            size={12}
            weight="medium"
            tone="secondary"
            tracking={0.5}
            style={styles.cardHead}
          >
            MEASUREMENTS
          </AppText>
          {FIELD_KEYS.map((key) => (
            <MeasurementField
              key={key}
              label={titleCase(MEASUREMENT_LABELS[key])}
              value={fields[key]}
              onChange={(v) => setField(key, v)}
            />
          ))}
          <AppText tone="tertiary" size={12} style={styles.hint}>
            Enter what you know — even one measurement gives a recommendation.
          </AppText>
        </View>

        {saveAndRecommend.isError ? (
          <AppText tone="secondary" size={13}>
            Couldn&apos;t get a recommendation. Please try again.
          </AppText>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {canSubmit ? (
          <GradientButton
            label={saveAndRecommend.isPending ? 'Finding your size…' : 'Get my size'}
            onPress={onSubmit}
          />
        ) : (
          <Button
            label={saveAndRecommend.isPending ? 'Finding your size…' : 'Get my size'}
            variant="ghost"
            disabled
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  header: { gap: spacing.xs, marginBottom: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  body: { gap: spacing.md, paddingBottom: spacing.lg },
  brandList: { gap: spacing.sm },
  card: {
    backgroundColor: colors.black[800],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  cardHead: { marginTop: spacing.md, marginBottom: spacing.xs },
  hint: { marginTop: spacing.sm, marginBottom: spacing.sm },
  footer: { paddingTop: spacing.sm },
});
