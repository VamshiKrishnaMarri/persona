import { useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, Trash2 } from 'lucide-react-native';
import {
  AppText,
  GradientButton,
  IconButton,
  ImagePlaceholder,
  colors,
  radius,
  spacing,
} from '@persona/ui';
import { prettyLabel } from '../attributes';
import { useDeleteItem, useWardrobeItem } from '../api/queries';
import type { WardrobeStackParamList } from '../wardrobe-stack';

function Row({
  label,
  value,
  swatch,
}: {
  label: string;
  value: string | null;
  swatch?: string;
}): JSX.Element | null {
  if (value === null || value === '') return null;
  return (
    <View style={styles.row}>
      <AppText tone="secondary" size={14}>
        {label}
      </AppText>
      <View style={styles.valueWrap}>
        {swatch !== undefined ? (
          <View style={[styles.swatch, { backgroundColor: swatch }]} />
        ) : null}
        <AppText size={14}>{value}</AppText>
      </View>
    </View>
  );
}

/** Swipeable photo gallery — one image fills the frame; dots appear when 2+. */
function PhotoGallery({ photos }: { photos: string[] }): JSX.Element {
  const width = useWindowDimensions().width - spacing.lg * 2;
  const [page, setPage] = useState(0);

  if (photos.length === 0) {
    return (
      <View style={styles.imgWrap}>
        <ImagePlaceholder style={styles.img} rounded={radius.lg} />
      </View>
    );
  }

  if (photos.length === 1) {
    return (
      <View style={styles.imgWrap}>
        <Image source={{ uri: photos[0] }} style={styles.img} resizeMode="cover" />
      </View>
    );
  }

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>): void => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next !== page) setPage(next);
  };

  return (
    <View>
      <View style={styles.imgWrap}>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onScroll}
        >
          {photos.map((uri) => (
            <Image key={uri} source={{ uri }} style={[styles.img, { width }]} resizeMode="cover" />
          ))}
        </ScrollView>
      </View>
      <View style={styles.dots}>
        {photos.map((uri, i) => (
          <View key={uri} style={[styles.dot, i === page ? styles.dotActive : null]} />
        ))}
      </View>
    </View>
  );
}

const list = (xs: string[] | undefined): string | null =>
  xs === undefined || xs.length === 0 ? null : xs.map((x) => prettyLabel(x)).join(', ');

/** Garment Details — the saved item's photos + attributes, with Edit and Delete. */
export function GarmentDetailScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<NativeStackNavigationProp<WardrobeStackParamList, 'GarmentDetail'>>();
  const { item } = useRoute<RouteProp<WardrobeStackParamList, 'GarmentDetail'>>().params;
  const remove = useDeleteItem();
  // The list gave us the item + its primary image; fetch the detail for the
  // full, ordered image set (falls back to the primary while loading).
  const detail = useWardrobeItem(item.id);

  const fromDetail = (detail.data?.images ?? [])
    .map((img) => img.url)
    .filter((url): url is string => url != null);
  const photos = fromDetail.length > 0 ? fromDetail : item.imageUrl != null ? [item.imageUrl] : [];

  const primary = item.colors?.[0];
  const label = item.name ?? item.subcategory ?? prettyLabel(item.category);

  const confirmDelete = (): void => {
    Alert.alert('Delete this garment?', `${label} will be removed from your wardrobe.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          remove.mutate(item.id);
          navigation.goBack();
        },
      },
    ]);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label="Back" onPress={() => navigation.goBack()} />
        <IconButton icon={Trash2} label="Delete garment" onPress={confirmDelete} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        <PhotoGallery photos={photos} />

        <AppText weight="semibold" size={24}>
          {label}
        </AppText>

        <View style={styles.card}>
          <Row label="Category" value={prettyLabel(item.category)} />
          <Row
            label="Subcategory"
            value={item.subcategory !== null ? prettyLabel(item.subcategory) : null}
          />
          <Row
            label="Colour"
            value={
              primary?.name ??
              (item.primaryColorFamily ? prettyLabel(item.primaryColorFamily) : null)
            }
            swatch={primary?.hex}
          />
          <Row label="Pattern" value={item.pattern !== null ? prettyLabel(item.pattern) : null} />
          <Row
            label="Formality"
            value={item.formality !== null ? prettyLabel(item.formality) : null}
          />
          <Row label="Material" value={list(item.materials?.map((m) => m.name))} />
          <Row label="Seasons" value={list(item.seasons)} />
          <Row label="Occasions" value={list(item.occasions)} />
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <GradientButton
          label="Edit details"
          onPress={() => navigation.navigate('GarmentEdit', { item })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  body: { gap: spacing.lg, paddingBottom: spacing.lg },
  imgWrap: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.black[800] },
  img: { width: '100%', aspectRatio: 1 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs, marginTop: spacing.sm },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  dotActive: { backgroundColor: colors.gold[500], width: 18 },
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
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  valueWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  swatch: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  footer: { paddingTop: spacing.sm },
});
