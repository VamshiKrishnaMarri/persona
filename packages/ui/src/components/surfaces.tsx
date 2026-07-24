import type { ReactNode } from 'react';
import { Image, StyleSheet, View, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, elevation, gradients, radius, spacing } from '../theme/tokens';
import { AppText } from './text';

/** Full-bleed app ground; optional standard horizontal padding. */
export function Screen({
  children,
  padded = true,
  style,
}: {
  children: ReactNode;
  padded?: boolean;
  style?: ViewStyle;
}): JSX.Element {
  return <View style={[styles.screen, padded && styles.padded, style]}>{children}</View>;
}

/** Dark rounded surface (mockup "Card"). */
export function Card({
  children,
  padded = true,
  raised = false,
  style,
}: {
  children: ReactNode;
  padded?: boolean;
  raised?: boolean;
  style?: ViewStyle;
}): JSX.Element {
  return (
    <View style={[styles.card, padded && styles.cardPad, raised && elevation.md, style]}>
      {children}
    </View>
  );
}

/**
 * Curated Persona-style placeholder for imagery (approved in lieu of stock): a
 * warm dark gradient panel, not a grey box. Replaced by real imagery later.
 */
export function ImagePlaceholder({
  label,
  uri,
  style,
  rounded = radius.lg,
}: {
  label?: string;
  /** When set, the real photo is shown over the placeholder gradient. */
  uri?: string;
  style?: ViewStyle;
  rounded?: number;
}): JSX.Element {
  return (
    <LinearGradient
      colors={gradients.surface}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.placeholder, { borderRadius: rounded }, style]}
    >
      {uri !== undefined ? (
        <Image
          source={{ uri }}
          resizeMode="cover"
          style={[StyleSheet.absoluteFillObject, { borderRadius: rounded }]}
          accessibilityIgnoresInvertColors
        />
      ) : null}
      <View style={[styles.sheen, { borderRadius: rounded }]} pointerEvents="none" />
      {label !== undefined && uri === undefined ? (
        <AppText
          tone="tertiary"
          size={12}
          weight="medium"
          tracking={1}
          style={styles.placeholderLabel}
        >
          {label}
        </AppText>
      ) : null}
    </LinearGradient>
  );
}

/** Large media card with an overlay slot (mockup Home / outfit hero). */
export function HeroCard({
  label,
  uri,
  aspectRatio = 0.82,
  overlay,
}: {
  label?: string;
  /** Real photo shown over the placeholder gradient (e.g. a wardrobe garment). */
  uri?: string;
  aspectRatio?: number;
  overlay?: ReactNode;
}): JSX.Element {
  return (
    <View style={[styles.hero, { aspectRatio }]}>
      <ImagePlaceholder
        label={label}
        uri={uri}
        style={StyleSheet.absoluteFillObject as ViewStyle}
        rounded={radius.lg}
      />
      {overlay !== undefined ? <View style={styles.overlay}>{overlay}</View> : null}
    </View>
  );
}

/** Circular avatar with initials fallback (Profile). */
export function Avatar({
  initials = '',
  size = 40,
}: {
  initials?: string;
  size?: number;
}): JSX.Element {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <AppText size={size * 0.36} weight="semibold" tone="secondary">
        {initials.slice(0, 2).toUpperCase()}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.black[900] },
  padded: { paddingHorizontal: spacing.lg },
  card: {
    backgroundColor: colors.black[800],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardPad: { padding: spacing.md },
  placeholder: { alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  sheen: { ...StyleSheet.absoluteFillObject, borderWidth: 1, borderColor: colors.border },
  placeholderLabel: { margin: 14, textTransform: 'uppercase' },
  hero: { borderRadius: radius.lg, overflow: 'hidden' },
  overlay: { position: 'absolute', top: spacing.md, right: spacing.md },
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.black[700],
    borderWidth: 1,
    borderColor: colors.border,
  },
});
