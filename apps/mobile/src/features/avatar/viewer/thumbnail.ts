import { GLView } from 'expo-gl';
import type { ExpoWebGLRenderingContext } from 'expo-gl';

/**
 * Capture a PNG thumbnail from the live GL context. Call AFTER a frame has
 * rendered (e.g. from an r3f `useFrame` on the frame you want, or after the model
 * `onLoaded`). Returns a local file URI, or null if capture isn't supported.
 *
 * In an r3f scene, get `gl.getContext()` (three WebGLRenderer → the expo-gl context)
 * or pass the context captured from <Canvas onCreated={({ gl }) => …}>.
 */
export async function captureThumbnail(
  gl: ExpoWebGLRenderingContext,
  options: { flip?: boolean; compress?: number } = {},
): Promise<string | null> {
  try {
    const snapshot = await GLView.takeSnapshotAsync(gl, {
      format: 'png',
      flip: options.flip ?? true,
      compress: options.compress ?? 0.9,
    });
    return typeof snapshot.uri === 'string' ? snapshot.uri : null;
  } catch {
    return null; // capture unsupported on this device/driver — caller degrades
  }
}
