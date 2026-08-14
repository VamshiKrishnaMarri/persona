import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AvatarCanvas } from './AvatarCanvas';
import { CAMERA_PRESETS, DEFAULT_PRESET_KEY } from './camera-presets';

/**
 * Full-screen avatar viewer: the GLB canvas plus camera-preset chips and an
 * orbit toggle. Remounts the canvas on preset change (via `key`) to re-seat the camera.
 *
 * Style note (this app's Expo/RN New Arch + NativeWind gotcha): Pressable uses a
 * STATIC style array + useState, never the function-style `style={() => …}` (which
 * gets dropped here).
 */
export function AvatarViewerScreen({ glbUri }: { glbUri: string }) {
  const [presetKey, setPresetKey] = useState(DEFAULT_PRESET_KEY);
  const [orbit, setOrbit] = useState(true);

  return (
    <View style={styles.root}>
      <AvatarCanvas key={presetKey} uri={glbUri} presetKey={presetKey} orbit={orbit} />

      <View style={styles.controls}>
        {CAMERA_PRESETS.map((p) => {
          const active = p.key === presetKey;
          return (
            <Pressable key={p.key} onPress={() => setPresetKey(p.key)} style={[styles.chip, active && styles.chipActive]}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{p.label}</Text>
            </Pressable>
          );
        })}
        <Pressable onPress={() => setOrbit((v) => !v)} style={[styles.chip, orbit && styles.chipActive]}>
          <Text style={[styles.chipText, orbit && styles.chipTextActive]}>Orbit</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B0B0D' },
  controls: {
    position: 'absolute',
    bottom: 28,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  chipActive: { backgroundColor: '#C9A25E', borderColor: '#C9A25E' },
  chipText: { color: '#E7E3DA', fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#0B0B0D' },
});
