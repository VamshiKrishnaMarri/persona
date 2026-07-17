import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Heart } from 'lucide-react-native';
import { AppText, ImagePlaceholder, TopBar, colors, radius, spacing } from '@persona/ui';

const STYLES = [
  { id: 'minimal', name: 'Minimal', desc: 'Clean, simple and timeless pieces.' },
  { id: 'classic', name: 'Classic', desc: 'Refined staples that never date.' },
  { id: 'street', name: 'Street', desc: 'Relaxed, expressive, everyday edge.' },
  { id: 'bold', name: 'Bold', desc: 'Statement colour and confident cuts.' },
  { id: 'relaxed', name: 'Relaxed', desc: 'Soft, easy, comfort-first layers.' },
];

export interface StyleScreenProps {
  onBack: () => void;
  onNext: (liked: string[]) => void;
  onSkip: () => void;
}

/** Onboarding · style (mockup 2/5). Swipe through styles; like the ones that fit. */
export function StyleScreen({ onBack, onNext, onSkip }: StyleScreenProps): JSX.Element {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [liked, setLiked] = useState<string[]>([]);

  const current = STYLES[index];
  const isLiked = current !== undefined && liked.includes(current.id);

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>): void => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    setIndex(Math.max(0, Math.min(STYLES.length - 1, next)));
  };
  const toggleLike = (): void => {
    if (current === undefined) return;
    setLiked((prev) =>
      prev.includes(current.id) ? prev.filter((s) => s !== current.id) : [...prev, current.id],
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.headerPad}>
        <TopBar
          onBack={onBack}
          trailing={
            <AppText tone="secondary" size={14} weight="medium">
              2/5
            </AppText>
          }
        />
      </View>

      <AppText weight="semibold" size={26} style={styles.title}>
        Which style feels most like you?
      </AppText>
      <AppText tone="secondary" size={14} style={styles.sub}>
        Swipe to choose
      </AppText>

      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        style={styles.carousel}
      >
        {STYLES.map((s) => (
          <View key={s.id} style={[styles.page, { width }]}>
            <View style={styles.card}>
              <ImagePlaceholder style={StyleSheet.absoluteFill as object} rounded={radius.lg} />
              <View style={styles.overlay}>
                <AppText weight="semibold" size={24}>
                  {s.name}
                </AppText>
                <AppText tone="secondary" size={14} style={styles.cardDesc}>
                  {s.desc}
                </AppText>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable accessibilityRole="button" onPress={onSkip} hitSlop={12}>
          <AppText tone="secondary" size={15}>
            Skip
          </AppText>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isLiked ? 'Unlike style' : 'Like style'}
          onPress={toggleLike}
          style={({ pressed }) => [
            styles.heart,
            isLiked && styles.heartOn,
            pressed && styles.pressed,
          ]}
        >
          <Heart
            size={22}
            color={isLiked ? colors.gold[400] : colors.text.primary}
            fill={isLiked ? colors.gold[400] : 'transparent'}
            strokeWidth={1.5}
          />
        </Pressable>

        <Pressable accessibilityRole="button" onPress={() => onNext(liked)} hitSlop={12}>
          <AppText weight="medium" size={15}>
            Next
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900] },
  headerPad: { paddingHorizontal: spacing.lg },
  title: { paddingHorizontal: spacing.lg, marginTop: spacing.sm, textAlign: 'center' },
  sub: { marginTop: spacing.sm, textAlign: 'center' },
  carousel: { flex: 1, marginTop: spacing.lg },
  page: { paddingHorizontal: spacing.lg, justifyContent: 'center' },
  card: { flex: 1, marginVertical: spacing.md, borderRadius: radius.lg, overflow: 'hidden' },
  overlay: { flex: 1, justifyContent: 'flex-end', padding: spacing.lg },
  cardDesc: { marginTop: 6 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
  heart: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.black[800],
  },
  heartOn: { borderColor: colors.gold[500] },
  pressed: { opacity: 0.85 },
});
