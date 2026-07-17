import { ScrollView, StyleSheet } from 'react-native';
import { spacing } from '@persona/ui';
import { Chip } from '../../../components/ui';
import type { WardrobeCategory } from '../api/types';

const FILTERS: { label: string; category?: WardrobeCategory }[] = [
  { label: 'All' },
  { label: 'Tops', category: 'top' },
  { label: 'Bottoms', category: 'bottom' },
  { label: 'Shoes', category: 'footwear' },
  { label: 'Outers', category: 'outerwear' },
];

/** Category filter row (mockup "All · Tops · Bottoms · Shoes · Outers"). */
export function FilterChips({
  active,
  onChange,
}: {
  active: WardrobeCategory | undefined;
  onChange: (category: WardrobeCategory | undefined) => void;
}): JSX.Element {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {FILTERS.map((f) => (
        <Chip
          key={f.label}
          label={f.label}
          selected={active === f.category}
          onPress={() => onChange(f.category)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingRight: spacing.lg },
});
