import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { colors, spacing } from '../theme/tokens';
import { AppText } from './text';
import { Button } from './buttons';

/** A low-contrast placeholder block used while content loads. */
export function Skeleton({
  width = '100%',
  height = 16,
  rounded = 8,
  style,
}: {
  width?: number | `${number}%`;
  height?: number;
  rounded?: number;
  style?: ViewStyle;
}): JSX.Element {
  return (
    <View
      style={[{ width, height, borderRadius: rounded, backgroundColor: colors.black[700] }, style]}
    />
  );
}

/** Generic centred loading state (no spinner, per the motion spec). */
export function LoadingState({ label = 'Loading…' }: { label?: string }): JSX.Element {
  return (
    <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel={label}>
      <Skeleton width="60%" height={18} />
      <Skeleton width="80%" height={12} />
      <Skeleton width="40%" height={12} />
    </View>
  );
}

/** Empty state — a sparkle, a title, a message, and an optional action. */
export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message?: string;
  action?: ReactNode;
}): JSX.Element {
  return (
    <View style={styles.center}>
      <AppText tone="accent" size={22} style={styles.sparkle} accessibilityElementsHidden>
        ✦
      </AppText>
      <AppText weight="semibold" size={18}>
        {title}
      </AppText>
      {message !== undefined ? (
        <AppText tone="secondary" size={14} style={styles.note}>
          {message}
        </AppText>
      ) : null}
      {action !== undefined ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

/** Error state — a title, a message, and an optional retry. */
export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}): JSX.Element {
  return (
    <View style={styles.center}>
      <AppText weight="semibold" size={18}>
        {title}
      </AppText>
      {message !== undefined ? (
        <AppText tone="secondary" size={14} style={styles.note}>
          {message}
        </AppText>
      ) : null}
      {onRetry !== undefined ? (
        <View style={styles.action}>
          <Button label="Try again" variant="ghost" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing['3xl'],
    gap: spacing.sm,
  },
  sparkle: { marginBottom: spacing.xs },
  note: { textAlign: 'center', maxWidth: 280 },
  action: { marginTop: spacing.md, width: 180 },
});
