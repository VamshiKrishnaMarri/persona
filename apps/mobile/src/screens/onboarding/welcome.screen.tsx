import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Button, colors, spacing, typography } from '@persona/ui';
import personaMark from '../../../assets/brand/persona-mark.png';

export interface WelcomeScreenProps {
  onGetStarted: () => void;
  onSignIn: () => void;
}

/**
 * Onboarding · welcome (mockup screen 1). Dark ground with a soft warm glow, the
 * letter-spaced PERSONA wordmark under a champagne sparkle, the tagline, an ivory
 * primary pill, and a quiet sign-in link. The official face-mark logo replaces
 * the sparkle once the vector asset is provided (Design Review 0001).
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
      <View style={styles.center}>
        <Image
          source={personaMark}
          style={styles.mark}
          resizeMode="contain"
          accessibilityLabel="Persona"
        />
        <AppText
          weight="light"
          size={30}
          tracking={typography.tracking.wordmark}
          accessibilityRole="header"
        >
          PERSONA
        </AppText>
        <AppText tone="secondary" size={15} tracking={0.3} style={styles.tagline}>
          AI Stylist That{'\n'}Understands You
        </AppText>
      </View>

      <View style={styles.actions}>
        <Button label="Get Started" onPress={onGetStarted} />
        <Pressable accessibilityRole="button" onPress={onSignIn} hitSlop={12}>
          <AppText tone="secondary" size={14}>
            I already have an account
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  mark: { width: 148, height: 148, borderRadius: 24, marginBottom: spacing.md },
  tagline: { textAlign: 'center' },
  actions: { alignItems: 'center', gap: spacing.lg },
});
