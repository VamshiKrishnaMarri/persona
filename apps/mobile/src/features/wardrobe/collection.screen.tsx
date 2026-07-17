import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search, X } from 'lucide-react-native';
import { colors, radius, spacing, typography } from '@persona/ui';
import { AppText } from '../../components/ui';
import { ApiError } from '../../lib/api-client';
import { track } from '../../lib/analytics';
import { FilterChips } from './components/filter-chips';
import { GarmentTile } from './components/garment-tile';
import { EmptyState, ErrorState, LoadingGrid } from './components/collection-states';
import { useDeleteItem, useToggleFavorite, useWardrobeItems } from './api/queries';
import type { WardrobeCategory } from './api/types';

/**
 * Wardrobe · My Collection (mockup). Live Slice-3 API via TanStack Query:
 * category filter chips, client-side search, loading/empty/error states,
 * pull-to-refresh, and optimistic favourite/delete. Requires an auth token
 * (see the auth-store / Design Review 0001) — unauthenticated renders a sign-in
 * prompt rather than failing hard.
 */
export function CollectionScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const [category, setCategory] = useState<WardrobeCategory | undefined>(undefined);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');

  const query = useWardrobeItems({ status: 'active', category, limit: 100 });
  const favorite = useToggleFavorite();
  const remove = useDeleteItem();

  useEffect(() => {
    track('wardrobe_opened');
  }, []);

  const items = useMemo(() => {
    const all = query.data?.items ?? [];
    const q = search.trim().toLowerCase();
    if (q === '') return all;
    return all.filter((it) =>
      [it.name, it.subcategory, it.brand, it.category].some(
        (field) => field !== null && field.toLowerCase().includes(q),
      ),
    );
  }, [query.data, search]);

  const toggleSearch = (): void => {
    setSearchOpen((open) => {
      if (open) setSearch('');
      return !open;
    });
  };

  const isUnauthenticated = query.error instanceof ApiError && query.error.status === 401;
  const filtered = search.trim() !== '' || category !== undefined;

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.header}>
        <AppText weight="semibold" size={24}>
          My Collection
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={searchOpen ? 'Close search' : 'Search wardrobe'}
          hitSlop={10}
          onPress={toggleSearch}
        >
          {searchOpen ? (
            <X size={22} color={colors.text.secondary} strokeWidth={1.5} />
          ) : (
            <Search size={22} color={colors.text.secondary} strokeWidth={1.5} />
          )}
        </Pressable>
      </View>

      {searchOpen ? (
        <View style={styles.searchWrap}>
          <Search size={16} color={colors.text.tertiary} strokeWidth={1.5} />
          <TextInput
            autoFocus
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={() => track('wardrobe_search', { hasQuery: search.trim().length > 0 })}
            placeholder="Search your wardrobe"
            placeholderTextColor={colors.text.tertiary}
            style={styles.searchInput}
            returnKeyType="search"
            accessibilityLabel="Search your wardrobe"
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
        <View style={styles.body}>
          <LoadingGrid />
        </View>
      ) : query.isError ? (
        <ErrorState
          message={query.error instanceof Error ? query.error.message : 'Please try again.'}
          unauthenticated={isUnauthenticated}
          onRetry={() => void query.refetch()}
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
          ListEmptyComponent={<EmptyState filtered={filtered} />}
          renderItem={({ item }) => (
            <GarmentTile
              item={item}
              onToggleFavorite={(it) => favorite.mutate({ id: it.id, isFavorite: !it.isFavorite })}
              onDelete={(it) => remove.mutate(it.id)}
            />
          )}
        />
      )}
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
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.black[800],
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 44,
    marginBottom: spacing.md,
  },
  searchInput: {
    flex: 1,
    color: colors.text.primary,
    fontSize: 15,
    fontFamily: typography.family.regular,
    padding: 0,
  },
  chips: { marginBottom: spacing.md },
  body: { flex: 1 },
  list: { gap: spacing.md, paddingBottom: spacing['2xl'] },
  column: { gap: spacing.md },
});
