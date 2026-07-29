import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Sparkles } from 'lucide-react-native';
import { AppText, colors, spacing } from '@persona/ui';

/** The stylist "thinking out loud" — cycles while Gemini reasons (~15–25s). */
const PHRASES = [
  'Reviewing your wardrobe…',
  'Weighing the occasion…',
  'Balancing colour and proportion…',
  'Layering and pairing pieces…',
  'Assembling your looks…',
];

/**
 * A calm, premium waiting state. A softly pulsing sparkle over cycling stylist
 * phrases — turns a long AI call into a moment that feels considered, not stalled.
 */
export function StylingLoader(): JSX.Element {
  const pulse = useRef(new Animated.Value(0)).current;
  const [phrase, setPhrase] = useState(0);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  useEffect(() => {
    const id = setInterval(() => setPhrase((p) => (p + 1) % PHRASES.length), 2600);
    return () => clearInterval(id);
  }, []);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });

  return (
    <View style={styles.root}>
      <Animated.View style={{ transform: [{ scale }], opacity }}>
        <Sparkles size={40} color={colors.gold[400]} strokeWidth={1.6} />
      </Animated.View>
      <AppText size={17} weight="medium" style={styles.phrase}>
        {PHRASES[phrase]}
      </AppText>
      <AppText size={13} tone="tertiary" style={styles.sub}>
        Styling from your wardrobe
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  phrase: { marginTop: spacing.lg, textAlign: 'center' },
  sub: { textAlign: 'center' },
});
