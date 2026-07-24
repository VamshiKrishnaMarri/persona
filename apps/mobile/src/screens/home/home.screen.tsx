import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { Bell, ChevronRight, Heart, Menu, Plus } from 'lucide-react-native';
import {
  AppText,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  GradientButton,
  HeroCard,
  IconButton,
  ImagePlaceholder,
  Row,
  SectionHeader,
  Skeleton,
  colors,
  radius,
  spacing,
} from '@persona/ui';
import { useWardrobeItems } from '../../features/wardrobe/api/queries';
import type { WardrobeItem } from '../../features/wardrobe/api/types';
import { prettyLabel } from '../../features/wardrobe/attributes';
import type { MainTabsParamList } from '../../navigation/main-tabs';

type HomeNav = BottomTabNavigationProp<MainTabsParamList, 'Home'>;

const greeting = (): string => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};
const today = (): string =>
  new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

const isVerified = (it: WardrobeItem): boolean =>
  (it.aiMetadata as { status?: string } | null)?.status === 'verified';

const labelOf = (it: WardrobeItem): string => it.name ?? it.subcategory ?? prettyLabel(it.category);

/** A tappable garment thumbnail for the horizontal strips. */
function Thumb({ item, onPress }: { item: WardrobeItem; onPress: () => void }): JSX.Element {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={labelOf(item)} onPress={onPress}>
      <View style={styles.thumbImgWrap}>
        {item.imageUrl != null ? (
          <Image source={{ uri: item.imageUrl }} style={styles.thumbImg} resizeMode="cover" />
        ) : (
          <ImagePlaceholder style={styles.thumbImg} rounded={radius.md} />
        )}
        {item.isFavorite ? (
          <View style={styles.thumbHeart}>
            <Heart size={12} color={colors.gold[400]} fill={colors.gold[400]} strokeWidth={1.5} />
          </View>
        ) : null}
      </View>
      <AppText size={13} numberOfLines={1} style={styles.thumbLabel}>
        {labelOf(item)}
      </AppText>
      <AppText tone="tertiary" size={11} numberOfLines={1}>
        {prettyLabel(item.category)}
      </AppText>
    </Pressable>
  );
}

function Strip({
  items,
  onOpen,
}: {
  items: WardrobeItem[];
  onOpen: (it: WardrobeItem) => void;
}): JSX.Element {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.strip}
    >
      {items.map((it) => (
        <Thumb key={it.id} item={it} onPress={() => onOpen(it)} />
      ))}
    </ScrollView>
  );
}

function StatCard({ value, label }: { value: number; label: string }): JSX.Element {
  return (
    <Card style={styles.stat}>
      <AppText weight="semibold" size={28}>
        {String(value)}
      </AppText>
      <AppText tone="secondary" size={13}>
        {label}
      </AppText>
    </Card>
  );
}

/**
 * Home — grounded in the user's real wardrobe (not placeholders): a hero of the
 * latest garment, closet stats, and recently-added / favourite strips. The AI
 * outfit recommendation lands here once Persona Core ships; until then Home
 * honestly reflects what the person actually owns.
 */
export function HomeScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<HomeNav>();
  const query = useWardrobeItems({ status: 'active', limit: 100 });

  const items = (query.data?.items ?? []).filter(isVerified);
  const byNewest = [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const recent = byNewest.slice(0, 12);
  const favourites = byNewest.filter((it) => it.isFavorite).slice(0, 12);
  const hero = byNewest.find((it) => it.imageUrl != null) ?? byNewest[0];

  const openItem = (item: WardrobeItem): void =>
    navigation.navigate('Wardrobe', { screen: 'GarmentDetail', params: { item } });
  const goAdd = (): void => navigation.navigate('Add');
  const goWardrobe = (): void => navigation.navigate('Wardrobe', { screen: 'Collection' });

  const header = (
    <View style={styles.header}>
      <IconButton icon={Menu} label="Menu" />
      <View style={styles.greeting}>
        <AppText weight="semibold" size={17}>
          {greeting()}
        </AppText>
        <AppText tone="tertiary" size={12}>
          {today()}
        </AppText>
      </View>
      <IconButton icon={Bell} label="Notifications" />
    </View>
  );

  const body = ((): JSX.Element => {
    if (query.isLoading) {
      return (
        <View style={styles.loading}>
          <Skeleton height={320} rounded={radius.lg} />
          <Row gap="md">
            <Skeleton height={80} rounded={radius.lg} style={styles.flex1} />
            <Skeleton height={80} rounded={radius.lg} style={styles.flex1} />
          </Row>
          <Skeleton height={150} rounded={radius.lg} />
        </View>
      );
    }

    if (query.isError) {
      return (
        <ErrorState
          message="We couldn't load your wardrobe."
          onRetry={() => void query.refetch()}
        />
      );
    }

    if (items.length === 0) {
      return (
        <EmptyState
          title="Your wardrobe is empty"
          message="Add your first garment and Persona will start building your style."
          action={<GradientButton label="Add your first garment" onPress={goAdd} />}
        />
      );
    }

    return (
      <>
        <SectionHeader
          title="Your closet"
          trailing={
            <Badge
              label={`${String(items.length)} ${items.length === 1 ? 'piece' : 'pieces'}`}
              tone="gold"
            />
          }
        />

        {hero !== undefined ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open ${labelOf(hero)}`}
            onPress={() => openItem(hero)}
          >
            <HeroCard
              uri={hero.imageUrl ?? undefined}
              label="Latest addition"
              overlay={
                hero.isFavorite ? (
                  <View style={styles.heroHeart}>
                    <Heart
                      size={18}
                      color={colors.gold[400]}
                      fill={colors.gold[400]}
                      strokeWidth={1.5}
                    />
                  </View>
                ) : undefined
              }
            />
            <View style={styles.heroCaption}>
              <View style={styles.flex1}>
                <AppText weight="semibold" size={17} numberOfLines={1}>
                  {labelOf(hero)}
                </AppText>
                <AppText tone="tertiary" size={13}>
                  Latest addition · {prettyLabel(hero.category)}
                </AppText>
              </View>
              <ChevronRight size={20} color={colors.text.tertiary} />
            </View>
          </Pressable>
        ) : null}

        <Row gap="md">
          <StatCard value={items.length} label={items.length === 1 ? 'Garment' : 'Garments'} />
          <StatCard value={favourites.length} label="Favourites" />
        </Row>

        <SectionHeader
          title="Recently added"
          trailing={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="See all garments"
              onPress={goWardrobe}
              style={styles.seeAll}
            >
              <AppText tone="accent" size={13}>
                See all
              </AppText>
              <ChevronRight size={16} color={colors.gold[400]} />
            </Pressable>
          }
        />
        <Strip items={recent} onOpen={openItem} />

        {favourites.length > 0 ? (
          <>
            <SectionHeader title="Favourites" />
            <Strip items={favourites} onOpen={openItem} />
          </>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add a garment"
          onPress={goAdd}
          style={styles.addRow}
        >
          <Plus size={18} color={colors.gold[400]} />
          <AppText tone="accent" size={14} weight="medium">
            Add a garment
          </AppText>
        </Pressable>
      </>
    );
  })();

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.sm, paddingBottom: spacing['2xl'] },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {header}
        {body}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900] },
  content: { paddingHorizontal: spacing.lg, gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  greeting: { alignItems: 'center' },
  flex1: { flex: 1 },
  loading: { gap: spacing.lg },
  heroHeart: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11,11,13,0.55)',
  },
  heroCaption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  stat: { flex: 1, gap: spacing.xs },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  strip: { gap: spacing.md, paddingRight: spacing.lg },
  thumbImgWrap: {
    width: 128,
    height: 128,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.black[800],
  },
  thumbImg: { width: 128, height: 128 },
  thumbHeart: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11,11,13,0.55)',
  },
  thumbLabel: { marginTop: spacing.xs, width: 128 },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
});
