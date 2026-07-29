import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Maximize2, Sparkles, X } from 'lucide-react-native';
import { AppText, Button, ErrorState, GradientButton, colors, radius, spacing } from '@persona/ui';
import type { AvatarView } from '@persona/types';
import { deleteAvatar, getAvatar } from './api/avatar-api';
import type { AvatarStackParamList } from './avatar-stack';

type Nav = NativeStackNavigationProp<AvatarStackParamList, 'AvatarResult'>;

/** Preview viewer: pinch-to-zoom + fullscreen. (Interactive GLB rotation lands with the native 3D module.) */
function AvatarPreview({ uri }: { uri: string }): JSX.Element {
  const [full, setFull] = useState(false);
  return (
    <>
      <View style={styles.stage}>
        <ScrollView
          maximumZoomScale={4}
          minimumZoomScale={1}
          contentContainerStyle={styles.zoomContent}
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
        >
          <Image source={{ uri }} style={styles.preview} resizeMode="contain" />
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Full screen"
          onPress={() => setFull(true)}
          style={styles.fsBtn}
        >
          <Maximize2 size={18} color={colors.text.primary} />
        </Pressable>
      </View>
      <Modal visible={full} transparent animationType="fade" onRequestClose={() => setFull(false)}>
        <View style={styles.modalRoot}>
          <ScrollView
            maximumZoomScale={5}
            minimumZoomScale={1}
            contentContainerStyle={styles.modalZoom}
            centerContent
          >
            <Image source={{ uri }} style={styles.modalImg} resizeMode="contain" />
          </ScrollView>
          <Pressable
            accessibilityLabel="Close"
            onPress={() => setFull(false)}
            style={styles.closeBtn}
          >
            <X size={22} color={colors.text.primary} />
          </Pressable>
        </View>
      </Modal>
    </>
  );
}

/**
 * Avatar Result — owns the async lifecycle. Polls until the job is terminal:
 * a calm processing state (generation takes minutes), a success state with the
 * avatar preview (zoom + fullscreen) + regenerate/delete, or a friendly error
 * with retry. Never a dead end.
 */
export function AvatarResultScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const qc = useQueryClient();
  const { avatarId } = useRoute<RouteProp<AvatarStackParamList, 'AvatarResult'>>().params;

  const query = useQuery<AvatarView>({
    queryKey: ['avatar', avatarId],
    queryFn: () => getAvatar(avatarId),
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s === 'ready' || s === 'failed' ? false : 2500;
    },
  });

  const data = query.data;
  const status = data?.status;

  const onDelete = async (): Promise<void> => {
    await deleteAvatar(avatarId).catch(() => undefined);
    await qc.invalidateQueries({ queryKey: ['avatar', 'me'] });
    navigation.navigate('AvatarHome');
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.lg }]}>
      {status === undefined || status === 'queued' || status === 'processing' ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.gold[400]} />
          <AppText size={20} weight="semibold" style={styles.procTitle}>
            Building your avatar
          </AppText>
          <AppText tone="secondary" size={14} style={styles.procNote}>
            Crafting your 3D digital twin from your photos. This can take a few minutes — you can
            leave this screen and come back.
          </AppText>
          <View style={styles.statusPill}>
            <Sparkles size={14} color={colors.gold[400]} />
            <AppText size={12} tone="secondary" tracking={0.5}>
              {(status ?? 'queued').toUpperCase()}
            </AppText>
          </View>
        </View>
      ) : status === 'failed' ? (
        <View style={styles.center}>
          <ErrorState
            title="We couldn't finish your avatar"
            message={data?.failureReason ?? 'Please try again with clearer, full-length photos.'}
            onRetry={() => navigation.replace('AvatarWizard', {})}
          />
        </View>
      ) : (
        <View style={styles.fill}>
          <AppText size={13} tone="accent" weight="medium" tracking={2}>
            YOUR DIGITAL TWIN
          </AppText>
          <AppText size={28} weight="semibold" style={styles.title}>
            Avatar ready
          </AppText>
          {data?.previewUrl !== null && data?.previewUrl !== undefined ? (
            <AvatarPreview uri={data.previewUrl} />
          ) : null}
          <View style={styles.meta}>
            <AppText size={13} tone="tertiary">
              3D model (.{data?.meshFormat ?? 'glb'}) · v{String(data?.version ?? 1)} ·{' '}
              {data?.provider ?? 'mock'}
            </AppText>
          </View>
          <View style={[styles.actions, { paddingBottom: insets.bottom + spacing.md }]}>
            <GradientButton label="Done" onPress={() => navigation.navigate('AvatarHome')} />
            <View style={styles.secondaryRow}>
              <View style={styles.secondaryBtn}>
                <Button
                  label="Regenerate"
                  variant="ghost"
                  onPress={() => navigation.replace('AvatarWizard', { regenerate: true })}
                />
              </View>
              <View style={styles.secondaryBtn}>
                <Button label="Delete" variant="ghost" onPress={() => void onDelete()} />
              </View>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  fill: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  procTitle: { marginTop: spacing.lg },
  procNote: { textAlign: 'center', marginTop: spacing.sm, lineHeight: 20 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  title: { marginTop: spacing.xs, marginBottom: spacing.md },
  stage: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.black[800],
    overflow: 'hidden',
  },
  zoomContent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  preview: { width: '100%', height: '100%', minHeight: 360 },
  fsBtn: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  meta: { marginTop: spacing.md, alignItems: 'center' },
  actions: { marginTop: spacing.md },
  secondaryRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  secondaryBtn: { flex: 1 },
  modalRoot: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)' },
  modalZoom: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  modalImg: { width: 400, height: 700, maxWidth: '100%' },
  closeBtn: { position: 'absolute', top: 60, right: spacing.lg, padding: spacing.sm },
});
