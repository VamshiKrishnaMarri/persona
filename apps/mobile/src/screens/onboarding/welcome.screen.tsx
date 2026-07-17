import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing, typography } from '@persona/ui';

export interface WelcomeScreenProps {
  /** Begin the onboarding flow. */
  onGetStarted: () => void;
  /** Route an existing user to sign-in. */
  onSignIn: () => void;
}

/**
 * Onboarding · welcome (mockup screen 1). Faithful to the approved design: a
 * dark ground with a soft warm glow, the letter-spaced PERSONA wordmark under a
 * champagne sparkle, the tagline, an ivory primary pill, and a quiet sign-in
 * link. The official face-mark logo replaces the sparkle once the vector asset
 * is provided (see the Design Review).
 */
export function WelcomeScreen({ onGetStarted, onSignIn }: WelcomeScreenProps): JSX.Element {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.root,
        { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl },
      ]}
    >
      <View style={styles.glow} pointerEvents="none" />

      <View style={styles.center}>
        <Text style={styles.sparkle} accessibilityElementsHidden>
          ✦
        </Text>
        <Text style={styles.wordmark} accessibilityRole="header">
          PERSONA
        </Text>
        <Text style={styles.tagline}>AI Stylist That{'\n'}Understands You</Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={onGetStarted}
          style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
        >
          <Text style={styles.ctaLabel}>Get Started</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onSignIn} hitSlop={12}>
          <Text style={styles.signIn}>I already have an account</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.black[900],
    paddingHorizontal: spacing.lg,
  },
  // Soft champagne glow behind the wordmark (approximation of the mockup's
  // radial gradient; a true gradient lands with the gradient primitive).
  glow: {
    position: 'absolute',
    top: '20%',
    alignSelf: 'center',
    width: 340,
    height: 340,
    borderRadius: 999,
    backgroundColor: 'rgba(201, 162, 94, 0.10)',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  sparkle: {
    color: colors.gold[400],
    fontSize: 24,
    marginBottom: spacing.sm,
  },
  wordmark: {
    color: colors.ivory[100],
    fontSize: 30,
    fontWeight: typography.weight.light,
    letterSpacing: typography.tracking.wordmark,
    fontFamily: typography.fontFamily,
  },
  tagline: {
    color: colors.text.secondary,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  actions: {
    alignItems: 'center',
    gap: spacing.lg,
  },
  cta: {
    width: '100%',
    backgroundColor: colors.ivory[100],
    borderRadius: radius.full,
    paddingVertical: 17,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
  ctaLabel: {
    color: colors.text.onLight,
    fontSize: 16,
    fontWeight: typography.weight.semibold,
  },
  signIn: {
    color: colors.text.secondary,
    fontSize: 14,
  },
});
