import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '@persona/ui';
import { AppText } from '../components/ui';

/**
 * Honest placeholder for a tab whose screen is not yet built or whose design is
 * not yet in the approved source. We do NOT invent a design here — the note
 * points at where the real work is tracked (Design Review 0001 / the build
 * order). Keeps the shell navigable without improvising screens.
 */
export function ComingSoonScreen({ title, note }: { title: string; note?: string }): JSX.Element {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.center}>
        <AppText tone="accent" size={22} style={styles.sparkle} accessibilityElementsHidden>
          ✦
        </AppText>
        <AppText weight="semibold" size={22}>
          {title}
        </AppText>
        {note !== undefined ? (
          <AppText tone="secondary" size={14} style={styles.note}>
            {note}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  sparkle: { marginBottom: spacing.xs },
  note: { textAlign: 'center' },
});
