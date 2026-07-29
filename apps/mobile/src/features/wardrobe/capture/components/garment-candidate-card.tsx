import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Check, ChevronDown, ChevronUp } from 'lucide-react-native';
import { AppText, ImagePlaceholder, colors, radius, spacing } from '@persona/ui';
import type { VerifyWardrobeItemInput } from '../../api/wardrobe-api';
import type { GarmentCandidate } from '../use-garment-capture';
import { AttributeEditor } from './attribute-editor';

const titleCase = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ');

/** A one-line summary of the suggested garment (category · colour · pattern). */
function summarize(c: GarmentCandidate): string {
  const a = c.analysis;
  const bits = [
    a.category?.value ?? c.label ?? 'garment',
    a.primaryColorFamily?.value,
    a.pattern?.value,
  ].filter((x): x is string => typeof x === 'string' && x !== '');
  return bits.map(titleCase).join(' · ');
}

/**
 * One detected garment in the review list: its crop, a suggested summary, a
 * select toggle (deselect wrong detections), and an expandable editor to correct
 * details before saving. Each card maps to an independent wardrobe item.
 */
export function GarmentCandidateCard({
  candidate,
  index,
  onToggle,
  onEdit,
}: {
  candidate: GarmentCandidate;
  index: number;
  onToggle: () => void;
  onEdit: (patch: VerifyWardrobeItemInput) => void;
}): JSX.Element {
  const [open, setOpen] = useState(false);
  const { selected } = candidate;

  return (
    <View style={[styles.card, selected ? styles.cardOn : styles.cardOff]}>
      <View style={styles.row}>
        <ImagePlaceholder
          uri={candidate.cropUrl ?? undefined}
          label={candidate.cropUrl === null ? 'garment' : undefined}
          rounded={radius.md}
          style={styles.thumb}
        />
        <View style={styles.body}>
          <AppText size={11} weight="medium" tone="tertiary" tracking={1}>
            {`GARMENT ${String(index + 1)}`}
          </AppText>
          <AppText size={16} weight="semibold" numberOfLines={1}>
            {summarize(candidate)}
          </AppText>
          <Pressable
            accessibilityRole="button"
            onPress={() => setOpen((o) => !o)}
            style={styles.editToggle}
            hitSlop={6}
          >
            <AppText size={13} tone="secondary">
              {open ? 'Hide details' : 'Edit details'}
            </AppText>
            {open ? (
              <ChevronUp size={14} color={colors.text.secondary} />
            ) : (
              <ChevronDown size={14} color={colors.text.secondary} />
            )}
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: selected }}
          accessibilityLabel={selected ? 'Deselect garment' : 'Select garment'}
          onPress={onToggle}
          hitSlop={10}
          style={[styles.check, selected ? styles.checkOn : styles.checkOff]}
        >
          {selected ? <Check size={16} color={colors.text.onLight} strokeWidth={3} /> : null}
        </Pressable>
      </View>

      {open ? (
        <View style={styles.editor}>
          <AttributeEditor initial={candidate.analysis} onChange={onEdit} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.black[800],
  },
  cardOn: { borderColor: colors.gold[400] },
  cardOff: { borderColor: colors.border, opacity: 0.55 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { width: 64, height: 82 },
  body: { flex: 1, gap: 2 },
  editToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  check: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  checkOn: { backgroundColor: colors.gold[400], borderColor: colors.gold[400] },
  checkOff: { backgroundColor: 'transparent', borderColor: colors.text.tertiary },
  editor: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm },
});
