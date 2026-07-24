import { useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import {
  AppText,
  EmptyState,
  ErrorState,
  IconButton,
  Row,
  SearchBar,
  Skeleton,
  colors,
  radius,
  spacing,
} from '@persona/ui';
import { ApiError } from '../../lib/api-client';
import { track } from '../../lib/analytics';
import { FilterChips } from './components/filter-chips';
import { GarmentTile } from './components/garment-tile';
import {
  DEFAULT_FILTERS,
  DEFAULT_SORT,
  FilterSortSheet,
  type BrowseFilters,
  type SortKey,
} from './components/filter-sort-sheet';
import { useDeleteItem, useToggleFavorite, useWardrobeItems } from './api/queries';
import type { WardrobeCategory, WardrobeItem } from './api/types';
import type { WardrobeStackParamList } from './wardrobe-stack';

/**
 * Wardrobe · My Collection (mockup). Live Slice-3 API via TanStack Query. Thin
 * composition of `@persona/ui` components (SearchBar, Chip, EmptyState,
 * ErrorState, Skeleton) + the feature's GarmentTile/FilterChips. Optimistic
 * favourite/delete; unauthenticated renders a sign-in prompt.
 */
const sortKey = (it: WardrobeItem): string =>
  (it.name ?? it.subcategory ?? it.category).toLowerCase();

function sortItems(items: WardrobeItem[], sort: SortKey): WardrobeItem[] {
  const copy = [...items];
  switch (sort) {
    case 'oldest':
      return copy.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    case 'recently_edited':
      return copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    case 'alphabetical':
      return copy.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
    case 'newest':
    default:
      return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
}

export function CollectionScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<NativeStackNavigationProp<WardrobeStackParamList, 'Collection'>>();
  const [category, setCategory] = useState<WardrobeCategory | undefined>(undefined);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [browseFilters, setBrowseFilters] = useState<BrowseFilters>(DEFAULT_FILTERS);
  const [browseSort, setBrowseSort] = useState<SortKey>(DEFAULT_SORT);
  const [sortOpen, setSortOpen] = useState(false);

  const query = useWardrobeItems({ status: 'active', category, limit: 100 });
  const favorite = useToggleFavorite();
  const remove = useDeleteItem();

  useEffect(() => {
    track('wardrobe_opened');
  }, []);

  const items = useMemo(() => {
    // Only saved garments belong in the wardrobe. A capture draft is created
    // before/while analysing (aiMetadata null → 'suggested'); it becomes a real
    // garment only when the user taps Save, which marks the analysis 'verified'.
    let list = (query.data?.items ?? []).filter(
      (it) => (it.aiMetadata as { status?: string } | null)?.status === 'verified',
    );
    const f = browseFilters;
    if (f.favoritesOnly) list = list.filter((it) => it.isFavorite);
    if (f.colorFamily !== undefined) {
      list = list.filter(
        (it) =>
          it.primaryColorFamily === f.colorFamily ||
          it.colors.some((c) => c.family === f.colorFamily),
      );
    }
    if (f.season !== undefined) list = list.filter((it) => it.seasons.includes(f.season as string));
    if (f.occasion !== undefined) {
      list = list.filter((it) => it.occasions.includes(f.occasion as string));
    }
    if (f.formality !== undefined) list = list.filter((it) => it.formality === f.formality);
    const q = search.trim().toLowerCase();
    if (q !== '') {
      list = list.filter((it) =>
        [it.name, it.subcategory, it.brand, it.category].some(
          (field) => field !== null && field.toLowerCase().includes(q),
        ),
      );
    }
    return sortItems(list, browseSort);
  }, [query.data, search, browseFilters, browseSort]);

  const toggleSearch = (): void => {
    setSearchOpen((open) => {
      if (open) setSearch('');
      return !open;
    });
  };

  const isUnauthenticated = query.error instanceof ApiError && query.error.status === 401;
  const anyBrowseFilter =
    browseFilters.favoritesOnly ||
    browseFilters.colorFamily !== undefined ||
    browseFilters.season !== undefined ||
    browseFilters.occasion !== undefined ||
    browseFilters.formality !== undefined;
  const filtered = search.trim() !== '' || category !== undefined || anyBrowseFilter;

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.header}>
        <AppText weight="semibold" size={24}>
          My Collection
        </AppText>
        <Row gap="xs">
          <IconButton
            icon={SlidersHorizontal}
            label="Filter and sort"
            onPress={() => setSortOpen(true)}
          />
          <IconButton
            icon={searchOpen ? X : Search}
            label={searchOpen ? 'Close search' : 'Search wardrobe'}
            onPress={toggleSearch}
          />
        </Row>
      </View>

      {searchOpen ? (
        <View style={styles.search}>
          <SearchBar
            value={search}
            onChangeText={setSearch}
            onSubmit={() => track('wardrobe_search', { hasQuery: search.trim().length > 0 })}
            placeholder="Search your wardrobe"
            autoFocus
          />
        </View>
      ) : null}

      <View style={styles.chips}>
        <FilterChips
          active={category}
          onChange={(next) => {
            setCategory(next);
            track('wardrobe_filter_changed', { category: next ?? 'all' });
          }}
        />
      </View>

      {query.isLoading ? (
        <View style={styles.skeletonGrid}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={styles.skeletonTile}>
              <Skeleton width="100%" height={150} rounded={radius.md} />
              <Skeleton width="70%" height={12} />
            </View>
          ))}
        </View>
      ) : query.isError ? (
        <ErrorState
          title={isUnauthenticated ? 'Sign in to see your wardrobe' : "Couldn't load your wardrobe"}
          message={
            isUnauthenticated
              ? 'Your session has ended.'
              : query.error instanceof Error
                ? query.error.message
                : 'Please try again.'
          }
          onRetry={isUnauthenticated ? undefined : () => void query.refetch()}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(it) => it.id}
          numColumns={2}
          columnWrapperStyle={styles.column}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
              tintColor={colors.text.secondary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={filtered ? 'No matches' : 'Your wardrobe is empty'}
              message={
                filtered
                  ? 'Try a different search or filter.'
                  : 'Add your first garment with the ＋ button to start building your collection.'
              }
            />
          }
          renderItem={({ item }) => (
            <GarmentTile
              item={item}
              onOpen={(it) => navigation.navigate('GarmentDetail', { item: it })}
              onToggleFavorite={(it) => favorite.mutate({ id: it.id, isFavorite: !it.isFavorite })}
              onDelete={(it) => remove.mutate(it.id)}
            />
          )}
        />
      )}

      <FilterSortSheet
        visible={sortOpen}
        onClose={() => setSortOpen(false)}
        filters={browseFilters}
        sort={browseSort}
        onFiltersChange={setBrowseFilters}
        onSortChange={setBrowseSort}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  search: { marginBottom: spacing.md },
  chips: { marginBottom: spacing.md },
  skeletonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  skeletonTile: { width: '47%', gap: spacing.sm },
  list: { gap: spacing.md, paddingBottom: spacing['2xl'] },
  column: { gap: spacing.md },
});
