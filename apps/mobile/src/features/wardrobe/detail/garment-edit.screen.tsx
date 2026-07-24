import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft } from 'lucide-react-native';
import { AppText, GradientButton, IconButton, colors, spacing } from '@persona/ui';
import { AttributeEditor } from '../capture/components/attribute-editor';
import type { ExtractedAttributes } from '../capture/use-garment-capture';
import { useUpdateItem } from '../api/queries';
import type { VerifyWardrobeItemInput } from '../api/wardrobe-api';
import type { WardrobeStackParamList } from '../wardrobe-stack';

/** Edit a saved garment's attributes (reuses the capture review editor). */
export function GarmentEditScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<NativeStackNavigationProp<WardrobeStackParamList, 'GarmentEdit'>>();
  const { item } = useRoute<RouteProp<WardrobeStackParamList, 'GarmentEdit'>>().params;
  const update = useUpdateItem();
  const [payload, setPayload] = useState<VerifyWardrobeItemInput | null>(null);

  // Stable ref so the editor's effect doesn't re-fire every render.
  const initial = useMemo<ExtractedAttributes>(
    () => ({
      category: item.category !== null ? { value: item.category, confidence: 1 } : undefined,
      subcategory:
        item.subcategory !== null ? { value: item.subcategory, confidence: 1 } : undefined,
      primaryColorFamily:
        item.primaryColorFamily !== null
          ? { value: item.primaryColorFamily, confidence: 1 }
          : undefined,
      pattern: item.pattern !== null ? { value: item.pattern, confidence: 1 } : undefined,
      formality: item.formality !== null ? { value: item.formality, confidence: 1 } : undefined,
      seasons: { value: item.seasons, confidence: 1 },
      occasions: { value: item.occasions, confidence: 1 },
      colors: {
        value: item.colors.map((c) => ({ family: c.family, name: c.name, hex: c.hex })),
        confidence: 1,
      },
      materials: {
        value: item.materials.map((m) => ({ name: m.name, percentage: m.percentage })),
        confidence: 1,
      },
    }),
    [item],
  );

  const onSave = async (): Promise<void> => {
    if (payload === null) return;
    await update.mutateAsync({ id: item.id, patch: payload });
    navigation.popToTop();
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label="Back" onPress={() => navigation.goBack()} />
        <AppText weight="semibold" size={18}>
          Edit garment
        </AppText>
        <View style={styles.spacer} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        <AttributeEditor
          initial={initial}
          initialName={item.name ?? undefined}
          onChange={setPayload}
        />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <GradientButton
          label={update.isPending ? 'Saving…' : 'Save changes'}
          onPress={() => void onSave()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  spacer: { width: 40 },
  body: { paddingVertical: spacing.lg },
  footer: { paddingTop: spacing.sm },
});
