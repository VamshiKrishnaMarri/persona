import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import { Check, ChevronLeft } from 'lucide-react-native';
import {
  AppText,
  BottomSheet,
  Button,
  GradientButton,
  IconButton,
  ImagePlaceholder,
  TextField,
  colors,
  radius,
  spacing,
} from '@persona/ui';
import { useAvatarGeneration } from './use-avatar-generation';
import type { AvatarStackParamList } from './avatar-stack';

type Nav = NativeStackNavigationProp<AvatarStackParamList, 'AvatarWizard'>;

const TIPS = [
  'Full body, head to feet',
  'Good, even lighting',
  'Plain background if you can',
  'No mirror shots or sitting',
];

/**
 * Create your avatar — one photo is all it takes. The AI generates a 3D digital
 * twin from a single full-length shot; adding your height is an optional tap
 * that makes the twin true-to-scale for sizing.
 */
export function AvatarWizardScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const regenerate = useRoute<RouteProp<AvatarStackParamList, 'AvatarWizard'>>().params?.regenerate;
  const gen = useAvatarGeneration();

  const [photo, setPhoto] = useState<{ uri: string; type: string } | null>(null);
  const [addHeight, setAddHeight] = useState(false);
  const [height, setHeight] = useState('');
  const [sheet, setSheet] = useState(false);

  const heightCm = Number(height);
  const heightValid =
    !addHeight || (Number.isFinite(heightCm) && heightCm >= 50 && heightCm <= 260);
  const canGenerate = photo !== null && heightValid && gen.phase === 'idle';

  const pick = async (source: 'camera' | 'gallery'): Promise<void> => {
    setSheet(false);
    const perm =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const opts: ImagePicker.ImagePickerOptions = {
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
    };
    const res =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(opts)
        : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || res.assets.length === 0) return;
    const asset = res.assets[0];
    if (asset !== undefined) setPhoto({ uri: asset.uri, type: asset.mimeType ?? 'image/jpeg' });
  };

  const onGenerate = async (): Promise<void> => {
    if (photo === null) return;
    const id = await gen.generate({
      frontUri: photo.uri,
      frontType: photo.type,
      ...(addHeight && heightValid ? { heightCm } : {}),
      ...(regenerate === true ? { regenerate: true } : {}),
    });
    if (id !== null) navigation.replace('AvatarResult', { avatarId: id });
  };

  const busy = gen.phase !== 'idle';

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label="Back" onPress={() => navigation.goBack()} />
        <AppText size={18} weight="semibold">
          Create your avatar
        </AppText>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        <AppText size={26} weight="semibold">
          One full-length photo
        </AppText>
        <AppText tone="secondary" size={14} style={styles.sub}>
          That&apos;s it — the AI builds your 3D digital twin from a single photo.
        </AppText>

        <Pressable onPress={() => setSheet(true)} style={styles.dropzone}>
          <ImagePlaceholder
            uri={photo?.uri}
            label={photo === null ? 'Tap to add your photo' : undefined}
            style={styles.silhouette}
          />
        </Pressable>
        {photo !== null ? (
          <Pressable onPress={() => setSheet(true)} hitSlop={8} style={styles.retake}>
            <AppText size={13} tone="secondary">
              Choose a different photo
            </AppText>
          </Pressable>
        ) : (
          <View style={styles.tips}>
            {TIPS.map((t) => (
              <View key={t} style={styles.tip}>
                <Check size={14} color={colors.gold[400]} strokeWidth={2.5} />
                <AppText size={13} tone="secondary">
                  {t}
                </AppText>
              </View>
            ))}
          </View>
        )}

        <Pressable
          onPress={() => setAddHeight((v) => !v)}
          style={styles.optionRow}
          accessibilityRole="switch"
          accessibilityState={{ checked: addHeight }}
        >
          <View style={styles.optionText}>
            <AppText size={15} weight="medium">
              Add my height
            </AppText>
            <AppText size={12} tone="tertiary">
              Optional — makes your twin true-to-scale for sizing
            </AppText>
          </View>
          <View style={[styles.toggle, addHeight ? styles.toggleOn : null]}>
            <View style={[styles.knob, addHeight ? styles.knobOn : null]} />
          </View>
        </Pressable>
        {addHeight ? (
          <TextField
            label="HEIGHT (CM)"
            value={height}
            onChangeText={setHeight}
            placeholder="178"
          />
        ) : null}

        {gen.error !== null ? (
          <AppText size={13} tone="secondary" style={styles.err}>
            {gen.error}
          </AppText>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {canGenerate || busy ? (
          <GradientButton
            label={
              busy ? (gen.phase === 'uploading' ? 'Uploading…' : 'Starting…') : 'Generate my avatar'
            }
            onPress={() => void onGenerate()}
          />
        ) : (
          <Button
            label={photo === null ? 'Add a photo to continue' : 'Enter a valid height'}
            variant="ghost"
            disabled
          />
        )}
      </View>

      <BottomSheet visible={sheet} onClose={() => setSheet(false)} title="Add your photo">
        <Button label="Take a photo" onPress={() => void pick('camera')} />
        <Button label="Choose from gallery" variant="ghost" onPress={() => void pick('gallery')} />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg },
  body: { paddingBottom: spacing.lg, gap: spacing.md },
  sub: { lineHeight: 20, marginTop: -spacing.xs },
  dropzone: { marginTop: spacing.sm },
  silhouette: { width: '100%', height: 380 },
  retake: { alignSelf: 'center' },
  tips: { gap: spacing.sm },
  tip: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.black[800],
  },
  optionText: { flex: 1, gap: 2 },
  toggle: {
    width: 46,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.black[600],
    padding: 3,
    justifyContent: 'center',
  },
  toggleOn: { backgroundColor: colors.gold[500] },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.ivory[100] },
  knobOn: { alignSelf: 'flex-end' },
  err: { marginTop: spacing.xs },
  footer: { paddingTop: spacing.sm },
});
