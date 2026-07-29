import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppText, GradientButton, TextField, colors, spacing } from '@persona/ui';
import { useTwinGeneration } from './use-twin-generation';
import type { TwinStackParamList } from './twin-stack';

type Nav = NativeStackNavigationProp<TwinStackParamList, 'TwinStart'>;

/**
 * Start screen for the Digital Twin. Collects height (+ optional weight) and
 * kicks off generation. On focus it also *resumes* an in-flight job (restart
 * recovery) by jumping straight to progress.
 */
export function TwinStartScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { start, resume } = useTwinGeneration();
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');

  // Restart recovery: if a job is already in flight, reconnect to it.
  useFocusEffect(
    useCallback(() => {
      void resume().then((resumed) => {
        if (resumed) navigation.navigate('TwinProgress');
      });
    }, [resume, navigation]),
  );

  const heightCm = Number(height);
  const heightOk = Number.isFinite(heightCm) && heightCm >= 50 && heightCm <= 260;
  const weightKg = weight.trim() === '' ? undefined : Number(weight);
  const weightOk =
    weight.trim() === '' ||
    (Number.isFinite(weightKg) && (weightKg ?? 0) >= 20 && (weightKg ?? 0) <= 400);

  const onCreate = (): void => {
    if (!heightOk || !weightOk) return;
    void start({ heightCm, ...(weightKg !== undefined ? { weightKg } : {}) });
    navigation.navigate('TwinProgress');
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.lg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        <AppText size={13} tone="accent" weight="medium" tracking={2}>
          PERSONA · DIGITAL TWIN
        </AppText>
        <AppText size={32} weight="semibold" style={styles.title}>
          Build your digital twin
        </AppText>
        <AppText size={15} tone="secondary" style={styles.sub}>
          We&apos;ll build a private 3D model of your body to power sizing, styling, and try-on.
          Start with your height.
        </AppText>

        <View style={styles.field}>
          <TextField
            label="HEIGHT (CM)"
            value={height}
            onChangeText={setHeight}
            placeholder="178"
          />
        </View>
        <View style={styles.field}>
          <TextField
            label="WEIGHT (KG) — OPTIONAL"
            value={weight}
            onChangeText={setWeight}
            placeholder="74"
          />
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {heightOk && weightOk ? (
          <GradientButton label="Create my digital twin" onPress={onCreate} />
        ) : (
          <View style={styles.disabled}>
            <AppText size={16} weight="semibold" tone="tertiary">
              Enter your height to continue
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
  title: { marginTop: spacing.xs },
  sub: { marginTop: spacing.sm, lineHeight: 22, marginBottom: spacing.lg },
  field: { marginTop: spacing.md },
  footer: { paddingTop: spacing.sm },
  disabled: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.black[800],
  },
});
