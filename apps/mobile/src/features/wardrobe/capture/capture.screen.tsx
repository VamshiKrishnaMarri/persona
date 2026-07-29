import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import {
  AppText,
  BottomSheet,
  Button,
  ErrorState,
  GradientButton,
  ImagePlaceholder,
  Screen,
  StagedProgress,
  spacing,
} from '@persona/ui';
import { useQueryClient } from '@tanstack/react-query';
import type { MainTabsParamList } from '../../../navigation/main-tabs';
import { wardrobeKeys } from '../api/queries';
import { GarmentCandidateCard } from './components/garment-candidate-card';
import { useGarmentCapture } from './use-garment-capture';

/**
 * Multi-Garment Capture. One photo of a full look → the server detects, crops,
 * and catalogues every garment → the person reviews the detected pieces,
 * deselects any that are wrong, and saves the rest as INDEPENDENT wardrobe items.
 * The original photo is temporary analysis input; each garment keeps its crop.
 */
export function CaptureScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp<MainTabsParamList>>();
  const capture = useGarmentCapture();
  const qc = useQueryClient();
  const [sheetOpen, setSheetOpen] = useState(false);

  const onSave = async (): Promise<void> => {
    const saved = await capture.save();
    if (saved === null || saved === 0) return;
    await qc.invalidateQueries({ queryKey: wardrobeKeys.lists() });
    capture.reset();
    navigation.navigate('Wardrobe');
  };

  const pickInto = (source: 'camera' | 'gallery'): void => {
    setSheetOpen(false);
    void capture.pick(source);
  };

  return (
    <Screen>
      <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
        <AppText weight="semibold" size={24} style={styles.title}>
          Add garments
        </AppText>

        {capture.phase === 'capturing' ? (
          <View style={styles.center}>
            <ImagePlaceholder label="One photo, every piece" style={styles.hero} />
            <AppText weight="semibold" size={18} style={styles.heroTitle}>
              Snap your whole outfit
            </AppText>
            <AppText tone="secondary" size={14} style={styles.heroNote}>
              Take one photo — Persona finds each garment, crops it, and catalogues them all.
            </AppText>
            <View style={styles.heroCta}>
              <GradientButton label="Take or choose a photo" onPress={() => setSheetOpen(true)} />
            </View>
          </View>
        ) : capture.phase === 'extracting' || capture.phase === 'saving' ? (
          <View style={styles.center}>
            <AppText weight="semibold" size={20}>
              {capture.phase === 'saving' ? 'Saving your garments' : 'Reading your outfit'}
            </AppText>
            <AppText tone="secondary" size={14} style={styles.centerNote}>
              This takes a few seconds.
            </AppText>
            <View style={styles.stages}>
              <StagedProgress stages={capture.stages} activeIndex={capture.stageIndex} />
            </View>
          </View>
        ) : capture.phase === 'review' ? (
          <View style={styles.fill}>
            <AppText tone="secondary" size={14} style={styles.reviewIntro}>
              Found {capture.candidates.length} garment
              {capture.candidates.length === 1 ? '' : 's'}. Deselect anything that isn&apos;t right,
              then save.
            </AppText>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
              {capture.candidates.map((c, i) => (
                <GarmentCandidateCard
                  key={c.key}
                  candidate={c}
                  index={i}
                  onToggle={() => capture.toggle(c.key)}
                  onEdit={(patch) => capture.edit(c.key, patch)}
                />
              ))}
            </ScrollView>
            <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
              {capture.selectedCount > 0 ? (
                <GradientButton
                  label={`Save ${String(capture.selectedCount)} garment${capture.selectedCount === 1 ? '' : 's'}`}
                  onPress={() => void onSave()}
                />
              ) : (
                <Button label="Select at least one garment" variant="ghost" disabled />
              )}
              <View style={styles.retake}>
                <Button label="Retake photo" variant="ghost" onPress={capture.reset} />
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.center}>
            <ErrorState
              title="Couldn't read that photo"
              message={capture.error ?? 'Try a clearer, full-length shot.'}
              onRetry={capture.reset}
            />
          </View>
        )}
      </View>

      <BottomSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title="Add a photo">
        <Button label="Take a photo" onPress={() => pickInto('camera')} />
        <Button label="Choose from gallery" variant="ghost" onPress={() => pickInto('gallery')} />
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
  title: { marginBottom: spacing.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { width: '100%', height: 220, marginBottom: spacing.lg },
  heroTitle: { textAlign: 'center' },
  heroNote: {
    textAlign: 'center',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.lg,
    lineHeight: 20,
  },
  heroCta: { alignSelf: 'stretch', marginTop: spacing.xl },
  centerNote: { marginTop: spacing.xs },
  stages: { marginTop: spacing['2xl'], alignSelf: 'stretch', paddingHorizontal: spacing.md },
  reviewIntro: { marginBottom: spacing.md, lineHeight: 20 },
  list: { gap: spacing.md, paddingBottom: spacing.lg },
  footer: { paddingTop: spacing.sm },
  retake: { marginTop: spacing.sm },
});
