import { StyleSheet, View } from 'react-native';
import { AppText, colors, radius, spacing } from '@persona/ui';
import type { ExtractedAttributes } from '../use-garment-capture';

const pretty = (s: string | undefined): string | null =>
  s === undefined ? null : s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const list = (xs: string[] | undefined): string | null => {
  if (xs === undefined || xs.length === 0) return null;
  return xs.map((x) => pretty(x)).join(', ');
};

/**
 * Renders the AI-extracted garment attributes for the review step. Read-only for
 * the MVP (confirm-only save); editing lands with the review design.
 */
export function AttributeReview({ attributes }: { attributes: ExtractedAttributes }): JSX.Element {
  const a = attributes;
  const primary = a.colors?.value?.[0];
  const rows: { key: string; value: string | null; swatch?: string }[] = [
    { key: 'Type', value: pretty(a.subcategory?.value) ?? pretty(a.category?.value) },
    { key: 'Category', value: pretty(a.category?.value) },
    { key: 'Pattern', value: pretty(a.pattern?.value) },
    { key: 'Formality', value: pretty(a.formality?.value) },
    {
      key: 'Color',
      value: primary?.name ?? pretty(a.primaryColorFamily?.value),
      swatch: primary?.hex,
    },
    { key: 'Material', value: list(a.materials?.value?.map((m) => m.name)) },
    { key: 'Seasons', value: list(a.seasons?.value) },
    { key: 'Occasions', value: list(a.occasions?.value) },
  ];
  const shown = rows.filter((r) => r.value !== null && r.value !== '');

  return (
    <View style={styles.card}>
      {shown.map((r, i) => (
        <View key={r.key} style={[styles.row, i < shown.length - 1 && styles.divider]}>
          <AppText tone="secondary" size={14}>
            {r.key}
          </AppText>
          <View style={styles.valueWrap}>
            {r.swatch !== undefined ? (
              <View style={[styles.swatch, { backgroundColor: r.swatch }]} />
            ) : null}
            <AppText size={14}>{r.value}</AppText>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.black[800],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
  },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  valueWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  swatch: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
});
