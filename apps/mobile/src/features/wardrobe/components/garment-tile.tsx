import { Alert, Image, Pressable, StyleSheet, View } from 'react-native';
import { Heart, MoreHorizontal } from 'lucide-react-native';
import { AppText, ImagePlaceholder, colors, radius, spacing } from '@persona/ui';
import type { WardrobeItem } from '../api/types';

/**
 * Grid tile (mockup "My Collection"): garment image, name, favourite, and a "…"
 * menu. The "…" opens a platform action sheet (Favourite / Delete) — a native
 * pattern, not invented UI. A dedicated detail/edit screen has no approved
 * design yet (raised in Design Review 0001), so the tile stays action-only.
 */
export function GarmentTile({
  item,
  onToggleFavorite,
  onDelete,
  onOpen,
}: {
  item: WardrobeItem;
  onToggleFavorite: (item: WardrobeItem) => void;
  onDelete: (item: WardrobeItem) => void;
  onOpen?: (item: WardrobeItem) => void;
}): JSX.Element {
  const label = item.name ?? item.subcategory ?? item.category;

  const confirmDelete = (): void => {
    Alert.alert('Delete this item?', `${label} will be removed from your wardrobe.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(item) },
    ]);
  };
  const openActions = (): void => {
    Alert.alert(label, undefined, [
      {
        text: item.isFavorite ? 'Remove favourite' : 'Add to favourites',
        onPress: () => onToggleFavorite(item),
      },
      { text: 'Delete', style: 'destructive', onPress: confirmDelete },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <View style={styles.tile}>
      <Pressable
        style={styles.imgWrap}
        accessibilityRole="button"
        accessibilityLabel={`Open ${label}`}
        onPress={() => onOpen?.(item)}
      >
        {item.imageUrl != null ? (
          <Image source={{ uri: item.imageUrl }} style={styles.img} resizeMode="cover" />
        ) : (
          <ImagePlaceholder style={styles.img} rounded={radius.md} />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            item.isFavorite ? `Remove ${label} from favourites` : `Favourite ${label}`
          }
          onPress={() => onToggleFavorite(item)}
          hitSlop={8}
          style={styles.fav}
        >
          <Heart
            size={16}
            color={item.isFavorite ? colors.gold[400] : colors.text.primary}
            fill={item.isFavorite ? colors.gold[400] : 'transparent'}
            strokeWidth={1.5}
          />
        </Pressable>
      </Pressable>
      <View style={styles.meta}>
        <AppText size={13} weight="medium" numberOfLines={1} style={styles.name}>
          {label}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Actions for ${label}`}
          hitSlop={8}
          onPress={openActions}
        >
          <MoreHorizontal size={18} color={colors.text.tertiary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, gap: spacing.sm },
  imgWrap: { position: 'relative', borderRadius: radius.md, overflow: 'hidden' },
  img: { width: '100%', aspectRatio: 1, borderRadius: radius.md },
  fav: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11,11,13,0.5)',
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  name: { flex: 1 },
});
