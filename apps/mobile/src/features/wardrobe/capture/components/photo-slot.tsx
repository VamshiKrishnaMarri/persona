import { Pressable, StyleSheet, View } from 'react-native';
import { Plus, RotateCcw } from 'lucide-react-native';
import { AppText, ImagePlaceholder, colors, radius, spacing } from '@persona/ui';
import type { CapturePhoto } from '../use-garment-capture';

/**
 * A single garment photo slot (front/back/detail). Capture-specific composition
 * of shared `@persona/ui` primitives — empty shows a dashed add target; filled
 * shows the photo with an upload/retry status overlay.
 */
export function PhotoSlot({
  label,
  photo,
  onPress,
  onRetry,
}: {
  label: string;
  photo: CapturePhoto | undefined;
  onPress: () => void;
  onRetry: () => void;
}): JSX.Element {
  if (photo === undefined) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Add ${label} photo`}
        onPress={onPress}
        style={styles.empty}
      >
        <Plus size={20} color={colors.text.secondary} strokeWidth={1.5} />
        <AppText size={12} tone="secondary" weight="medium">
          {label}
        </AppText>
      </Pressable>
    );
  }

  const failed = photo.status === 'failed';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={failed ? `Retry ${label} photo` : `${label} photo`}
      onPress={failed ? onRetry : onPress}
      style={styles.filled}
    >
      <ImagePlaceholder uri={photo.uri} style={StyleSheet.absoluteFillObject} rounded={radius.md} />
      {photo.status !== 'uploaded' ? (
        <View style={styles.overlay}>
          {failed ? (
            <View style={styles.retry}>
              <RotateCcw size={14} color={colors.text.primary} strokeWidth={1.5} />
              <AppText size={11} weight="medium">
                Retry
              </AppText>
            </View>
          ) : (
            <AppText size={11} weight="medium" tone="secondary">
              Uploading…
            </AppText>
          )}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  empty: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderStyle: 'dashed',
    backgroundColor: colors.black[800],
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  filled: { flex: 1, aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden' },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11,11,13,0.55)',
  },
  retry: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
