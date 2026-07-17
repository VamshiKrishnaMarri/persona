import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UploadCloud } from 'lucide-react-native';
import { AppText, Button, ImagePlaceholder, TopBar, colors, radius, spacing } from '@persona/ui';

export interface UploadOutfitScreenProps {
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
}

/**
 * Onboarding · upload a loved outfit (mockup 3/5, the roadmap-aligned final step).
 * The dashed target opens the picker in the Upload flow (a later item); here it
 * demonstrates the picked state so the flow is faithful and complete.
 */
export function UploadOutfitScreen({
  onBack,
  onNext,
  onSkip,
}: UploadOutfitScreenProps): JSX.Element {
  const insets = useSafeAreaInsets();
  const [picked, setPicked] = useState(false);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <TopBar
        onBack={onBack}
        trailing={
          <AppText tone="secondary" size={14} weight="medium">
            3/5
          </AppText>
        }
      />

      <View style={styles.body}>
        <AppText weight="semibold" size={26} style={styles.title}>
          Upload an outfit you absolutely love
        </AppText>
        <AppText tone="secondary" size={14} style={styles.sub}>
          We&apos;ll learn your style preferences.
        </AppText>

        {picked ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change outfit"
            onPress={() => setPicked(false)}
            style={styles.preview}
          >
            <ImagePlaceholder label="Outfit added" style={styles.previewImg} />
            <AppText tone="secondary" size={13} style={styles.change}>
              Tap to change
            </AppText>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Upload an outfit"
            onPress={() => setPicked(true)}
            style={({ pressed }) => [styles.dropzone, pressed && styles.pressed]}
          >
            <UploadCloud size={40} color={colors.text.secondary} strokeWidth={1.25} />
            <AppText weight="medium" size={16} style={styles.dropTitle}>
              Tap to upload
            </AppText>
            <AppText tone="tertiary" size={13}>
              or drag and drop
            </AppText>
            <AppText tone="tertiary" size={12} style={styles.dropMeta}>
              PNG, JPG up to 10MB
            </AppText>
          </Pressable>
        )}
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable accessibilityRole="button" onPress={onSkip} hitSlop={12}>
          <AppText tone="secondary" size={15}>
            Skip
          </AppText>
        </Pressable>
        <View style={styles.nextWrap}>
          <Button label="Next" onPress={onNext} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  body: { flex: 1 },
  title: { marginTop: spacing.sm, textAlign: 'center' },
  sub: { marginTop: spacing.sm, textAlign: 'center', marginBottom: spacing.xl },
  dropzone: {
    flex: 1,
    maxHeight: 380,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.black[800],
  },
  pressed: { opacity: 0.9 },
  dropTitle: { marginTop: spacing.sm },
  dropMeta: { marginTop: 2 },
  preview: { flex: 1, maxHeight: 380, alignItems: 'center' },
  previewImg: { width: '100%', flex: 1, borderRadius: radius.lg },
  change: { marginTop: spacing.sm },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
  },
  nextWrap: { width: 150 },
});
