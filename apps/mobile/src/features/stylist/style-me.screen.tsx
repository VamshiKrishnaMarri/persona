import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppText, Chip, GradientButton, TextField, colors, radius, spacing } from '@persona/ui';
import {
  ADVISOR_MODES,
  ADVISOR_MODE_LABELS,
  STYLE_FITS,
  type AdviceRequest,
  type AdvisorMode,
  type StyleFit,
  type StyleOccasion,
} from '@persona/types';
import { OCCASIONS } from './occasions';
import type { StylistStackParamList } from './stylist-stack';

type Nav = NativeStackNavigationProp<StylistStackParamList, 'StyleMe'>;

const MODE_CUE: Record<AdvisorMode, string> = {
  wardrobe: 'Only pieces you own',
  complete: 'Your pieces + what to add',
  inspire: 'A whole look, from scratch',
};

const WEATHER: readonly { label: string; value: string }[] = [
  { label: 'Warm', value: 'warm and sunny' },
  { label: 'Cool', value: 'cool' },
  { label: 'Rainy', value: 'rainy' },
  { label: 'Cold', value: 'cold' },
];

const COLORS = ['Black', 'White', 'Navy', 'Beige', 'Olive', 'Grey', 'Brown', 'Burgundy'] as const;
const PROMPTS = [
  'Old money',
  'Korean streetwear',
  'Luxury minimalism',
  'Wedding guest',
  'Interview',
] as const;

const titleCase = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Style Me — the advisor's front door. Describe the look you want, pick how the
 * advisor should source it, and it does the rest. Intent-first (free text), so
 * it reads "old money" or "look powerful for an interview" the way a stylist would.
 */
export function StyleMeScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();

  const [mode, setMode] = useState<AdvisorMode>('complete');
  const [style, setStyle] = useState('');
  const [occasion, setOccasion] = useState<StyleOccasion | null>(null);
  const [fit, setFit] = useState<StyleFit | null>(null);
  const [weather, setWeather] = useState<string | null>(null);
  const [budget, setBudget] = useState('');
  const [likedColors, setLikedColors] = useState<string[]>([]);

  const toggleColor = (c: string): void =>
    setLikedColors((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));

  const canGo = style.trim() !== '' || occasion !== null;

  const onAdvise = (): void => {
    if (!canGo) return;
    const request: AdviceRequest = {
      mode,
      ...(style.trim() !== '' ? { style: style.trim() } : {}),
      ...(occasion !== null ? { occasion } : {}),
      ...(fit !== null ? { fit } : {}),
      ...(weather !== null ? { weather } : {}),
      ...(budget.trim() !== '' ? { budget: budget.trim() } : {}),
      ...(likedColors.length > 0 ? { colors: likedColors.map((c) => c.toLowerCase()) } : {}),
    };
    navigation.navigate('Outfits', { request });
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.lg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <AppText size={13} tone="accent" weight="medium" tracking={2}>
            PERSONA ADVISOR
          </AppText>
          <AppText size={32} weight="semibold" style={styles.title}>
            What do you want to wear?
          </AppText>
          <AppText size={15} tone="secondary" style={styles.subtitle}>
            Describe the vibe — I&apos;ll style it for you, whatever&apos;s in your wardrobe.
          </AppText>
        </View>

        <TextField
          value={style}
          onChangeText={setStyle}
          placeholder="e.g. old money, Korean streetwear, interview"
        />
        <View style={styles.suggestRow}>
          {PROMPTS.map((p) => (
            <Chip key={p} label={p} selected={style.trim() === p} onPress={() => setStyle(p)} />
          ))}
        </View>

        <AppText size={12} weight="medium" tone="secondary" tracking={0.5} style={styles.section}>
          HOW SHOULD I STYLE IT?
        </AppText>
        <View style={styles.modes}>
          {ADVISOR_MODES.map((m) => {
            const active = m === mode;
            return (
              <Pressable
                key={m}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setMode(m)}
                style={[styles.mode, active ? styles.modeActive : null]}
              >
                <AppText size={15} weight="semibold" tone={active ? 'primary' : 'secondary'}>
                  {ADVISOR_MODE_LABELS[m]}
                </AppText>
                <AppText size={12} tone="tertiary">
                  {MODE_CUE[m]}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <AppText size={12} weight="medium" tone="secondary" tracking={0.5} style={styles.section}>
          OCCASION (OPTIONAL)
        </AppText>
        <View style={styles.chips}>
          {OCCASIONS.map((o) => (
            <Chip
              key={o.key}
              label={o.label}
              selected={occasion === o.key}
              onPress={() => setOccasion((p) => (p === o.key ? null : o.key))}
            />
          ))}
        </View>

        <AppText size={13} tone="tertiary" style={styles.label}>
          Fit
        </AppText>
        <View style={styles.chips}>
          {STYLE_FITS.map((f) => (
            <Chip
              key={f}
              label={titleCase(f)}
              selected={fit === f}
              onPress={() => setFit((p) => (p === f ? null : f))}
            />
          ))}
        </View>

        <AppText size={13} tone="tertiary" style={styles.label}>
          Weather
        </AppText>
        <View style={styles.chips}>
          {WEATHER.map((w) => (
            <Chip
              key={w.value}
              label={w.label}
              selected={weather === w.value}
              onPress={() => setWeather((p) => (p === w.value ? null : w.value))}
            />
          ))}
        </View>

        <AppText size={13} tone="tertiary" style={styles.label}>
          Colours you love
        </AppText>
        <View style={styles.chips}>
          {COLORS.map((c) => (
            <Chip
              key={c}
              label={c}
              selected={likedColors.includes(c)}
              onPress={() => toggleColor(c)}
            />
          ))}
        </View>

        {mode !== 'wardrobe' ? (
          <View style={styles.budget}>
            <TextField
              label="BUDGET (OPTIONAL)"
              value={budget}
              onChangeText={setBudget}
              placeholder="e.g. under $200"
            />
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {canGo ? (
          <GradientButton label="Style me" onPress={onAdvise} />
        ) : (
          <View style={styles.disabled}>
            <AppText size={16} weight="semibold" tone="tertiary">
              Describe a vibe or pick an occasion
            </AppText>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  body: { paddingBottom: spacing.xl },
  header: { marginBottom: spacing.lg },
  title: { marginTop: spacing.xs },
  subtitle: { marginTop: spacing.sm, lineHeight: 22 },
  suggestRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  section: { marginBottom: spacing.sm, marginTop: spacing.lg },
  modes: { gap: spacing.sm },
  mode: {
    gap: 2,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.black[800],
  },
  modeActive: { borderColor: colors.gold[400], backgroundColor: colors.black[700] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  label: { marginTop: spacing.md, marginBottom: spacing.sm },
  budget: { marginTop: spacing.md },
  footer: { paddingTop: spacing.sm },
  disabled: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.black[800],
  },
});
