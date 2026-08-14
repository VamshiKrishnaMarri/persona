import type { Vector3Tuple } from 'three';

/**
 * Camera presets for the avatar viewer. Positions assume a ~1.8 m humanoid GLB
 * standing on the origin (feet near y=0), so the target sits at chest height.
 */
export interface CameraPreset {
  readonly key: string;
  readonly label: string;
  readonly position: Vector3Tuple;
  readonly target: Vector3Tuple;
}

export const CAMERA_PRESETS: readonly CameraPreset[] = [
  { key: 'front', label: 'Front', position: [0, 1.4, 3.2], target: [0, 0.9, 0] },
  { key: 'threeQuarter', label: '3/4', position: [2.2, 1.5, 2.4], target: [0, 0.9, 0] },
  { key: 'side', label: 'Side', position: [3.3, 1.3, 0], target: [0, 0.9, 0] },
  { key: 'back', label: 'Back', position: [0, 1.4, -3.2], target: [0, 0.9, 0] },
];

export const DEFAULT_PRESET_KEY = 'front';

export function presetByKey(key: string): CameraPreset {
  return CAMERA_PRESETS.find((p) => p.key === key) ?? CAMERA_PRESETS[0];
}
