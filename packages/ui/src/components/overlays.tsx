import type { ReactNode } from 'react';
import { Modal as RNModal, Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../theme/tokens';
import { AppText } from './text';

/** Centred modal dialog over a dim backdrop. */
export function Modal({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}): JSX.Element {
  return (
    <RNModal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={styles.backdrop}
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={onClose}
      >
        <View style={styles.dialog} onStartShouldSetResponder={() => true}>
          {children}
        </View>
      </Pressable>
    </RNModal>
  );
}

/** Bottom-anchored sheet with a grabber + optional title. */
export function BottomSheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <RNModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={styles.backdrop}
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={onClose}
      >
        <View style={styles.sheet} onStartShouldSetResponder={() => true}>
          <View style={styles.grabber} />
          {title !== undefined ? (
            <AppText weight="semibold" size={16} style={styles.sheetTitle}>
              {title}
            </AppText>
          ) : null}
          {children}
        </View>
      </Pressable>
    </RNModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  dialog: {
    margin: spacing.lg,
    marginTop: 'auto',
    marginBottom: 'auto',
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.black[800],
    borderWidth: 1,
    borderColor: colors.border,
  },
  sheet: {
    padding: spacing.lg,
    paddingBottom: spacing['2xl'],
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    backgroundColor: colors.black[800],
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.black[500],
    alignSelf: 'center',
  },
  sheetTitle: { textAlign: 'center' },
});
