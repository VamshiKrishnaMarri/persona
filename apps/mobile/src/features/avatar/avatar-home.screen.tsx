import { Image, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { UserRound } from 'lucide-react-native';
import {
  AppText,
  Button,
  GradientButton,
  ImagePlaceholder,
  colors,
  radius,
  spacing,
} from '@persona/ui';
import type { AvatarView } from '@persona/types';
import { getMyAvatar } from './api/avatar-api';
import type { AvatarStackParamList } from './avatar-stack';

type Nav = NativeStackNavigationProp<AvatarStackParamList, 'AvatarHome'>;

const STATUS_LABEL: Record<string, string> = {
  queued: 'Queued',
  processing: 'Generating…',
  ready: 'Ready',
  failed: 'Needs a retry',
};

/**
 * Profile → digital twin home. Shows the user's current avatar (or an invitation
 * to create one). The entry point into the guided wizard, and where they return
 * after generating.
 */
export function AvatarHomeScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const qc = useQueryClient();
  const query = useQuery<AvatarView | null>({ queryKey: ['avatar', 'me'], queryFn: getMyAvatar });

  // Refresh when returning from the wizard/result.
  useFocusEffect(
    useCallback(() => {
      void qc.invalidateQueries({ queryKey: ['avatar', 'me'] });
    }, [qc]),
  );

  const avatar = query.data ?? null;
  const hasReady = avatar !== null && avatar.status === 'ready';

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.lg }]}>
      <AppText size={13} tone="accent" weight="medium" tracking={2}>
        PERSONA
      </AppText>
      <AppText size={32} weight="semibold" style={styles.title}>
        Your avatar
      </AppText>
      <AppText size={15} tone="secondary" style={styles.sub}>
        A persistent 3D digital twin that powers try-on, outfit preview, and smarter sizing.
      </AppText>

      <View style={styles.stage}>
        {hasReady && avatar.previewUrl !== null ? (
          <Image source={{ uri: avatar.previewUrl }} style={styles.preview} resizeMode="contain" />
        ) : (
          <ImagePlaceholder
            label={avatar !== null ? (STATUS_LABEL[avatar.status] ?? '') : 'No avatar yet'}
            style={styles.preview}
          />
        )}
        {avatar !== null && !hasReady ? (
          <View style={styles.badge}>
            <UserRound size={14} color={colors.gold[400]} />
            <AppText size={12} tone="secondary">
              {STATUS_LABEL[avatar.status] ?? avatar.status}
            </AppText>
          </View>
        ) : null}
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {hasReady ? (
          <>
            <GradientButton
              label="View avatar"
              onPress={() => navigation.navigate('AvatarResult', { avatarId: avatar.id })}
            />
            <View style={styles.secondary}>
              <Button
                label="Create a new one"
                variant="ghost"
                onPress={() => navigation.navigate('AvatarWizard', {})}
              />
            </View>
          </>
        ) : avatar !== null && (avatar.status === 'queued' || avatar.status === 'processing') ? (
          <GradientButton
            label="Check progress"
            onPress={() => navigation.navigate('AvatarResult', { avatarId: avatar.id })}
          />
        ) : (
          <GradientButton
            label="Create my avatar"
            onPress={() => navigation.navigate('AvatarWizard', {})}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black[900], paddingHorizontal: spacing.lg },
  title: { marginTop: spacing.xs },
  sub: { marginTop: spacing.sm, lineHeight: 22 },
  stage: {
    flex: 1,
    marginTop: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.black[800],
    overflow: 'hidden',
  },
  preview: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  footer: { paddingTop: spacing.lg },
  secondary: { marginTop: spacing.sm, alignItems: 'center' },
});
