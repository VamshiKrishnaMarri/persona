import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '@persona/ui';
import { AppText, Button, ImagePlaceholder } from '../../../components/ui';

/** Skeleton grid shown while the first page loads (no spinner, per motion spec). */
export function LoadingGrid(): JSX.Element {
  return (
    <View
      style={styles.grid}
      accessibilityLabel="Loading your wardrobe"
      accessibilityRole="progressbar"
    >
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={styles.skeleton}>
          <ImagePlaceholder style={styles.skelImg} rounded={radius.md} />
          <View style={styles.skelLine} />
        </View>
      ))}
    </View>
  );
}

/** Empty wardrobe, or no matches for the current search/filter. */
export function EmptyState({ filtered }: { filtered: boolean }): JSX.Element {
  return (
    <View style={styles.center}>
      <AppText tone="accent" size={22} style={styles.sparkle} accessibilityElementsHidden>
        ✦
      </AppText>
      <AppText weight="semibold" size={18}>
        {filtered ? 'No matches' : 'Your wardrobe is empty'}
      </AppText>
      <AppText tone="secondary" size={14} style={styles.note}>
        {filtered
          ? 'Try a different search or filter.'
          : 'Add your first garment with the ＋ button to start building your collection.'}
      </AppText>
    </View>
  );
}

/** Load failure, with a retry. Unauthenticated shows a sign-in prompt instead. */
export function ErrorState({
  message,
  unauthenticated,
  onRetry,
}: {
  message: string;
  unauthenticated: boolean;
  onRetry: () => void;
}): JSX.Element {
  return (
    <View style={styles.center}>
      <AppText weight="semibold" size={18}>
        {unauthenticated ? 'Sign in to see your wardrobe' : "Couldn't load your wardrobe"}
      </AppText>
      <AppText tone="secondary" size={14} style={styles.note}>
        {unauthenticated ? 'Your session has ended.' : message}
      </AppText>
      {!unauthenticated ? (
        <View style={styles.retry}>
          <Button label="Try again" variant="ghost" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  skeleton: { width: '47%', gap: spacing.sm },
  skelImg: { width: '100%', aspectRatio: 1, borderRadius: radius.md, opacity: 0.5 },
  skelLine: { height: 12, width: '70%', borderRadius: 6, backgroundColor: colors.black[700] },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing['3xl'],
    gap: spacing.sm,
  },
  sparkle: { marginBottom: spacing.xs },
  note: { textAlign: 'center', maxWidth: 280 },
  retry: { marginTop: spacing.md, width: 160 },
});
