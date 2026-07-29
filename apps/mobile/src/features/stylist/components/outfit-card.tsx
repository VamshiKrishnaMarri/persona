import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ShoppingBag, X } from 'lucide-react-native';
import { AppText, ImagePlaceholder, colors, radius, spacing } from '@persona/ui';
import type {
  AdvisorOutfit,
  OutfitConfidenceLevel,
  OutfitItem,
  ShoppingPriority,
  ShoppingSuggestion,
} from '@persona/types';

const CONFIDENCE_COLOR: Record<OutfitConfidenceLevel, string> = {
  high: colors.status.success,
  medium: colors.gold[400],
  low: colors.status.warning,
};

const PRIORITY_COLOR: Record<ShoppingPriority, string> = {
  high: colors.gold[400],
  medium: colors.mauve[400],
  low: colors.text.tertiary,
};

const ROLE_LABEL: Record<string, string> = {
  top: 'Top',
  bottom: 'Bottom',
  outerwear: 'Layer',
  shoes: 'Shoes',
  accessory: 'Accent',
};

const priceLabel = (p: ShoppingSuggestion['price']): string | null =>
  p === null ? null : `$${String(Math.round(p.min))}–${String(Math.round(p.max))}`;

/** An owned garment — its photo (or an elegant labelled panel) + role. */
function OwnedTile({ item }: { item: OutfitItem }): JSX.Element {
  return (
    <View style={styles.tile}>
      <ImagePlaceholder
        uri={item.imageUrl ?? undefined}
        label={item.imageUrl === null ? item.name : undefined}
        rounded={radius.md}
        style={styles.tileImage}
      />
      <AppText size={10} weight="medium" tone="tertiary" tracking={0.8}>
        {(ROLE_LABEL[item.role] ?? item.role).toUpperCase()}
      </AppText>
      <AppText size={12} tone="secondary" numberOfLines={1}>
        {item.name}
      </AppText>
    </View>
  );
}

/** A piece to acquire — a dashed "to add" tile with the item and its price band. */
function MissingTile({ item }: { item: ShoppingSuggestion }): JSX.Element {
  const price = priceLabel(item.price);
  return (
    <View style={styles.tile}>
      <View style={styles.missingImage}>
        <ShoppingBag size={26} color={colors.gold[400]} strokeWidth={1.5} />
        {price !== null ? (
          <AppText size={11} tone="secondary" style={styles.missingPrice}>
            {price}
          </AppText>
        ) : null}
      </View>
      <AppText size={10} weight="medium" tone="tertiary" tracking={0.8}>
        {`ADD · ${item.priority.toUpperCase()}`}
      </AppText>
      <AppText size={12} tone="secondary" numberOfLines={2}>
        {item.itemType}
      </AppText>
    </View>
  );
}

/** One curated look: owned + missing pieces, the reasoning, confidence, reject. */
export function OutfitCard({
  outfit,
  index,
  onReject,
}: {
  outfit: AdvisorOutfit;
  index: number;
  onReject: () => void;
}): JSX.Element {
  const accent = CONFIDENCE_COLOR[outfit.confidence];
  const tag =
    outfit.owned.length === 0
      ? 'Shopping look'
      : outfit.complete
        ? 'Wearable now'
        : 'Add a few pieces';

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <AppText size={11} weight="medium" tone="tertiary" tracking={1.2}>
            {`LOOK ${String(index + 1)} · ${tag.toUpperCase()}`}
          </AppText>
          <AppText size={20} weight="semibold" numberOfLines={2}>
            {outfit.title}
          </AppText>
        </View>
        <View style={[styles.pill, { borderColor: accent }]}>
          <View style={[styles.dot, { backgroundColor: accent }]} />
          <AppText size={12} weight="medium" tone="secondary">
            {outfit.confidence === 'high'
              ? 'High'
              : outfit.confidence === 'medium'
                ? 'Medium'
                : 'Low'}
          </AppText>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tiles}
      >
        {outfit.owned.map((item) => (
          <OwnedTile key={`o-${item.garmentId}`} item={item} />
        ))}
        {outfit.missing.map((item, i) => (
          <MissingTile key={`m-${item.role}-${String(i)}`} item={item} />
        ))}
      </ScrollView>

      <AppText size={15} style={styles.explanation}>
        {outfit.explanation}
      </AppText>

      {outfit.missing.length > 0 ? (
        <View style={styles.missingList}>
          <AppText size={11} weight="medium" tone="secondary" tracking={0.8}>
            TO COMPLETE THIS LOOK
          </AppText>
          {outfit.missing.map((m, i) => (
            <View key={`ml-${m.role}-${String(i)}`} style={styles.missingRow}>
              <View style={[styles.priDot, { backgroundColor: PRIORITY_COLOR[m.priority] }]} />
              <View style={styles.missingBody}>
                <AppText size={14} weight="medium">
                  {m.itemType}
                  {m.color !== null ? (
                    <AppText size={14} tone="tertiary">{`  ·  ${m.color}`}</AppText>
                  ) : null}
                  {priceLabel(m.price) !== null ? (
                    <AppText size={13} tone="accent">{`   ${priceLabel(m.price) ?? ''}`}</AppText>
                  ) : null}
                </AppText>
                <AppText size={13} tone="secondary" style={styles.missingReason}>
                  {m.reason}
                </AppText>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.footer}>
        <View style={styles.reasonRow}>
          <View style={[styles.dot, { backgroundColor: accent }]} />
          <AppText size={13} tone="tertiary" style={styles.reason}>
            {outfit.confidenceReason}
          </AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Not for me"
          onPress={onReject}
          hitSlop={8}
          style={styles.reject}
        >
          <X size={14} color={colors.text.tertiary} strokeWidth={2} />
          <AppText size={13} tone="tertiary">
            Not for me
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.black[800],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  headText: { flex: 1, gap: 2 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  tiles: { gap: spacing.sm, paddingRight: spacing.sm },
  tile: { width: 104, gap: 6 },
  tileImage: { width: 104, height: 132 },
  missingImage: {
    width: 104,
    height: 132,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.black[700],
  },
  missingPrice: { marginTop: 2 },
  explanation: { lineHeight: 22 },
  missingList: {
    gap: spacing.sm,
    backgroundColor: colors.black[900],
    borderRadius: radius.md,
    padding: spacing.md,
  },
  missingRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  priDot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  missingBody: { flex: 1, gap: 2 },
  missingReason: { lineHeight: 18 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  reasonRow: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  reason: { flex: 1, lineHeight: 18 },
  reject: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingLeft: spacing.sm,
  },
});
