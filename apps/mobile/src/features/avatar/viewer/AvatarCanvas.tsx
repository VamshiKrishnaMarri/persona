import { OrbitControls } from '@react-three/drei/native';
import { Canvas } from '@react-three/fiber/native';
import { Suspense } from 'react';
import { GlbModel } from './GlbModel';
import { DEFAULT_PRESET_KEY, presetByKey } from './camera-presets';

export interface AvatarCanvasProps {
  /** GLB source — a signed https URL or a local file:// path. */
  readonly uri: string;
  /** Camera preset key (see camera-presets). */
  readonly presetKey?: string;
  /** Enable orbit/pan/zoom gestures. */
  readonly orbit?: boolean;
  readonly background?: string;
}

/**
 * The GLB viewer surface (React Three Fiber, native). Three-point studio lighting +
 * orbit controls. Remount on preset change (via a `key` upstream) re-seats the camera.
 *
 * Needs on-device validation (expo-gl); a mobile slice isn't "done" until run on a
 * simulator. Deps: three, @react-three/fiber@8, @react-three/drei@9, expo-gl.
 */
export function AvatarCanvas({
  uri,
  presetKey = DEFAULT_PRESET_KEY,
  orbit = true,
  background = '#0B0B0D',
}: AvatarCanvasProps) {
  const preset = presetByKey(presetKey);
  return (
    <Canvas camera={{ position: preset.position, fov: 35, near: 0.1, far: 100 }} gl={{ antialias: true }}>
      <color attach="background" args={[background]} />
      {/* Three-point studio lighting */}
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 5, 4]} intensity={1.15} /> {/* key */}
      <directionalLight position={[-4, 2, -3]} intensity={0.5} /> {/* fill */}
      <directionalLight position={[0, 4, -5]} intensity={0.7} /> {/* rim */}
      <Suspense fallback={null}>
        <GlbModel uri={uri} />
      </Suspense>
      {orbit ? (
        <OrbitControls target={preset.target} enablePan enableZoom enableRotate minDistance={1.2} maxDistance={8} />
      ) : null}
    </Canvas>
  );
}
