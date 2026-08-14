import { useGLTF } from '@react-three/drei/native';
import { useEffect } from 'react';
import type { Group } from 'three';

/**
 * Loads a GLB (local file:// or remote https URL) and renders it. `useGLTF`
 * suspends while loading, so wrap this in <Suspense>. Auto-recenters nothing —
 * the camera presets assume a floor-standing humanoid.
 *
 * Animation-ready: when GLBs ship with clips, expose `animations` here and drive
 * them with drei's `useAnimations` (LivePortrait/MuseTalk outputs later).
 */
export function GlbModel({ uri, onLoaded }: { uri: string; onLoaded?: (root: Group) => void }) {
  const gltf = useGLTF(uri) as unknown as { scene: Group };

  useEffect(() => {
    if (gltf.scene && onLoaded) onLoaded(gltf.scene);
  }, [gltf.scene, onLoaded]);

  return <primitive object={gltf.scene} />;
}

/** Warm the cache before navigation so the viewer opens instantly. */
export function preloadGlb(uri: string): void {
  useGLTF.preload(uri);
}
