# Avatar Viewer (React Three Fiber / native)

Renders a GLB avatar inside Persona. Ready **before** the first real GLB — validate it
now against the mock/placeholder GLB the Avatar Engine produces, then drop in real
Hunyuan3D output unchanged (the viewer only cares about the GLB URI).

## Components
- `AvatarCanvas` — the R3F surface: three-point studio lighting, camera presets, orbit controls.
- `AvatarViewerScreen` — full-screen viewer with preset chips + orbit toggle.
- `GlbModel` — loads a GLB (`useGLTF`); `preloadGlb(uri)` warms the cache.
- `camera-presets` — front / 3-4 / side / back.
- `captureThumbnail(gl)` — PNG snapshot from the GL context (for list thumbnails).

```tsx
import { AvatarViewerScreen } from '@/features/avatar/viewer';
<AvatarViewerScreen glbUri={avatar.glbUrl} />   // signed https URL or local file://
```

## Install (once)
Added to `apps/mobile/package.json`; run from repo root:
```
pnpm install
npx expo install expo-gl expo-asset expo-file-system   # ensures Expo-52-compatible native versions
```
Pins: `@react-three/fiber@8` (React 18), `@react-three/drei@9`, `three@0.171`.

## Validation (required)
R3F-native depends on `expo-gl` and native rendering — **a mobile slice isn't done until
run on a simulator/device**. Verify: model loads, orbit/zoom works, presets re-seat the
camera, lighting reads well, thumbnail captures. Expect to tweak camera distances to the
real GLB's scale.

## Animation (roadmap)
`GlbModel` is animation-ready — when GLBs carry clips (LivePortrait/MuseTalk outputs),
expose `animations` and drive them with drei's `useAnimations`.
