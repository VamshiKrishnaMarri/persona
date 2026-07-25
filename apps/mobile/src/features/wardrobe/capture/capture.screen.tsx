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
  Row,
  Screen,
  StagedProgress,
  spacing,
} from '@persona/ui';
import { useQueryClient } from '@tanstack/react-query';
import type { MainTabsParamList } from '../../../navigation/main-tabs';
import type { VerifyWardrobeItemInput } from '../api/wardrobe-api';
import { wardrobeKeys } from '../api/queries';
import { AttributeEditor } from './components/attribute-editor';
import { PhotoSlot } from './components/photo-slot';
import {
  CAPTURE_SLOTS,
  useGarmentCapture,
  type CapturePhoto,
  type PhotoSlot as SlotName,
} from './use-garment-capture';

/**
 * Garment Capture Experience — the full journey from choosing a photo to a
 * successful analysis. Composed exclusively from `@persona/ui` (+ the feature's
 * PhotoSlot). Camera/gallery, multi-photo slots, resilient uploads, and the
 * ADR-0011 staged-progress animation. Feature logic lives in `useGarmentCapture`.
 */
export function CaptureScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp<MainTabsParamList>>();
  const capture = useGarmentCapture();
  const qc = useQueryClient();
  const [sheetSlot, setSheetSlot] = useState<SlotName | null>(null);
  const [edited, setEdited] = useState<VerifyWardrobeItemInput | null>(null);

  const photoFor = (slot: SlotName): CapturePhoto | undefined =>
    capture.photos.find((p) => p.slot === slot);

  const onSave = async (): Promise<void> => {
    if (edited === null) return;
    const ok = await capture.save(edited);
    if (!ok) return;
    await qc.invalidateQueries({ queryKey: wardrobeKeys.lists() });
    capture.reset();
    navigation.navigate('Wardrobe');
  };

  const pickInto = (source: 'camera' | 'gallery'): void => {
    const slot = sheetSlot;
    setSheetSlot(null);
    if (slot !== null) void capture.pick(source, slot);
  };

  return (
    <Screen>
      <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
        <AppText weight="semibold" size={24} style={styles.title}>
          Add a garment
        </AppText>

        {capture.phase === 'capturing' ? (
          <View style={styles.fill}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
              <AppText tone="secondary" size={14}>
                Add a few photos — front, back, and a detail shot help. We&apos;ll analyze the
                first.
              </AppText>
              <Row gap="md">
                {CAPTURE_SLOTS.map(({ slot, label }) => (
                  <PhotoSlot
                    key={slot}
                    label={label}
                    photo={photoFor(slot)}
                    onPress={() => setSheetSlot(slot)}
                    onRetry={() => {
                      const p = photoFor(slot);
                      if (p !== undefined) capture.retry(p.key);
                    }}
                  />
                ))}
              </Row>
              {capture.error !== null ? (
                <AppText tone="secondary" size={13}>
                  {capture.error}
                </AppText>
              ) : null}
            </ScrollView>
            <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
              {capture.canAnalyze ? (
                <GradientButton label="Analyze garment" onPress={() => void capture.analyze()} />
              ) : (
                <Button label="Analyze garment" variant="ghost" disabled />
              )}
            </View>
          </View>
        ) : capture.phase === 'analyzing' ? (
          <View style={styles.center}>
            <AppText weight="semibold" size={20}>
              Analyzing your garment
            </AppText>
            <AppText tone="secondary" size={14} style={styles.centerNote}>
              This takes a few seconds.
            </AppText>
            <View style={styles.stages}>
              <StagedProgress stages={capture.stages} activeIndex={capture.stageIndex} />
            </View>
          </View>
        ) : capture.phase === 'done' ? (
          <View style={styles.fill}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
              <AppText weight="semibold" size={20}>
                {capture.analysis !== null ? "Here's what we found" : 'Add the details'}
              </AppText>
              <AppText tone="secondary" size={14}>
                {capture.analysis !== null
                  ? "Edit anything that isn't right, then save it to your wardrobe."
                  : "Enter the garment's details, then save it to your wardrobe."}
              </AppText>
              <AttributeEditor initial={capture.analysis ?? {}} onChange={setEdited} />
              {capture.error !== null ? (
                <AppText tone="secondary" size={13}>
                  {capture.error}
                </AppText>
              ) : null}
            </ScrollView>
            <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
              <GradientButton
                label={capture.saving ? 'Saving…' : 'Save to wardrobe'}
                onPress={() => void onSave()}
              />
              <View style={styles.addAnother}>
                <Button label="Add another" variant="ghost" onPress={capture.reset} />
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.center}>
            <ErrorState
              title="Couldn't read it automatically"
              message={capture.error ?? 'Your photos are saved — add the details yourself.'}
              onRetry={() => void capture.analyze()}
            />
            <View style={styles.errorActions}>
              <GradientButton label="Enter details manually" onPress={capture.beginManualEntry} />
              <Button label="Back to photos" variant="ghost" onPress={capture.backToCapture} />
            </View>
          </View>
        )}
      </View>

      <BottomSheet
        visible={sheetSlot !== null}
        onClose={() => setSheetSlot(null)}
        title="Add a photo"
      >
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
  body: { gap: spacing.lg, paddingBottom: spacing.lg },
  footer: { paddingTop: spacing.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  centerNote: { marginTop: spacing.xs },
  stages: { marginTop: spacing['2xl'], alignSelf: 'stretch', paddingHorizontal: spacing.md },
  addAnother: { marginTop: spacing.sm },
  errorActions: {
    alignSelf: 'stretch',
    gap: spacing.sm,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
});
