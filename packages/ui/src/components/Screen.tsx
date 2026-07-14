import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../tokens';

export interface ScreenProps {
  /** Screen content. */
  children: ReactNode;
}

/**
 * The base full-bleed container every screen sits on. Establishes the ivory
 * canvas and standard page padding. Intentionally free of business logic.
 */
export function Screen({ children }: ScreenProps): JSX.Element {
  return <View style={styles.root}>{children}</View>;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
  },
});
