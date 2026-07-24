import { ScrollView, StyleSheet, View } from 'react-native';
import { AppText, BottomSheet, Button, Chip, spacing } from '@persona/ui';
import { COLOR_FAMILIES, FORMALITIES, OCCASIONS, SEASONS, prettyLabel } from '../attributes';

export type SortKey = 'newest' | 'oldest' | 'recently_edited' | 'alphabetical';

export interface BrowseFilters {
  colorFamily?: string;
  season?: string;
  occasion?: string;
  formality?: string;
  favoritesOnly: boolean;
}

export const DEFAULT_FILTERS: BrowseFilters = { favoritesOnly: false };
export const DEFAULT_SORT: SortKey = 'newest';

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'newest', label: 'Newest' },
  { key: 'oldest', label: 'Oldest' },
  { key: 'recently_edited', label: 'Recently edited' },
  { key: 'alphabetical', label: 'A–Z' },
];

function Section({ title, children }: { title: string; children: React.ReactNode }): JSX.Element {
  return (
    <View style={styles.section}>
      <AppText size={12} weight="medium" tone="secondary" tracking={0.5}>
        {title.toUpperCase()}
      </AppText>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

/** Filter + sort controls for the wardrobe (single-select facets + sort). */
export function FilterSortSheet({
  visible,
  onClose,
  filters,
  sort,
  onFiltersChange,
  onSortChange,
}: {
  visible: boolean;
  onClose: () => void;
  filters: BrowseFilters;
  sort: SortKey;
  onFiltersChange: (next: BrowseFilters) => void;
  onSortChange: (next: SortKey) => void;
}): JSX.Element {
  // Single-select toggle: tapping the active value clears it.
  const pick = (key: 'colorFamily' | 'season' | 'occasion' | 'formality', value: string): void =>
    onFiltersChange({ ...filters, [key]: filters[key] === value ? undefined : value });

  const hasFilters =
    filters.favoritesOnly ||
    filters.colorFamily !== undefined ||
    filters.season !== undefined ||
    filters.occasion !== undefined ||
    filters.formality !== undefined;

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Filter & sort">
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Section title="Sort by">
          {SORTS.map((s) => (
            <Chip
              key={s.key}
              label={s.label}
              selected={sort === s.key}
              onPress={() => onSortChange(s.key)}
            />
          ))}
        </Section>

        <Section title="Show">
          <Chip
            label="Favorites only"
            selected={filters.favoritesOnly}
            onPress={() => onFiltersChange({ ...filters, favoritesOnly: !filters.favoritesOnly })}
          />
        </Section>

        <Section title="Colour">
          {COLOR_FAMILIES.map((c) => (
            <Chip
              key={c}
              label={prettyLabel(c)}
              selected={filters.colorFamily === c}
              onPress={() => pick('colorFamily', c)}
            />
          ))}
        </Section>

        <Section title="Season">
          {SEASONS.map((s) => (
            <Chip
              key={s}
              label={prettyLabel(s)}
              selected={filters.season === s}
              onPress={() => pick('season', s)}
            />
          ))}
        </Section>

        <Section title="Occasion">
          {OCCASIONS.map((o) => (
            <Chip
              key={o}
              label={prettyLabel(o)}
              selected={filters.occasion === o}
              onPress={() => pick('occasion', o)}
            />
          ))}
        </Section>

        <Section title="Formality">
          {FORMALITIES.map((f) => (
            <Chip
              key={f}
              label={prettyLabel(f)}
              selected={filters.formality === f}
              onPress={() => pick('formality', f)}
            />
          ))}
        </Section>
      </ScrollView>

      <View style={styles.actions}>
        {hasFilters ? (
          <Button
            label="Clear filters"
            variant="ghost"
            onPress={() => onFiltersChange(DEFAULT_FILTERS)}
          />
        ) : null}
        <Button label="Done" onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 420 },
  section: { gap: spacing.sm, marginBottom: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { gap: spacing.sm, marginTop: spacing.xs },
});
