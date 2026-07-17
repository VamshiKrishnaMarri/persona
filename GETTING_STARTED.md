# Getting Started (macOS) — running Persona mobile on a simulator

A first-time setup to run the **Persona** app on an iOS Simulator or Android
Emulator. The app launches and is navigable **without a backend** (Welcome →
onboarding → tabs → Home); live data (Wardrobe, Capture) needs the API running
and a dev token.

Stack: Expo managed workflow + development builds (see
[docs/0005-mobile.md](docs/0005-mobile.md)).

---

## 1. Prerequisites

| Tool               | Version                                     | Install                                                                                                                                                                 |
| ------------------ | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Node**           | **20.11.0** (`.nvmrc`; engines `>=20.11.0`) | `nvm install && nvm use` in the repo root                                                                                                                               |
| **pnpm**           | **9.15.9** (`packageManager`)               | `corepack enable && corepack prepare pnpm@9.15.9 --activate`                                                                                                            |
| **Watchman**       | latest                                      | `brew install watchman`                                                                                                                                                 |
| **Xcode**          | latest from the App Store                   | + open once to accept the license; install **Command Line Tools** (`xcode-select --install`) and at least one **iOS Simulator runtime** (Xcode ▸ Settings ▸ Components) |
| **CocoaPods**      | latest                                      | `brew install cocoapods` — needed only for a **dev build** (`expo run:ios`), not for Expo Go                                                                            |
| **Android Studio** | latest                                      | install the **Android SDK**, an **emulator (AVD)**, and **JDK 17**; add `platform-tools` to `PATH` and set `ANDROID_HOME` (e.g. `~/Library/Android/sdk`)                |

Verify: `node -v` → v20.11.0 · `pnpm -v` → 9.15.9 · `xcrun simctl list devices` shows a simulator · `adb devices` runs.

## 2. Install dependencies

```bash
git clone <repo> && cd persona
corepack enable
nvm use            # picks up .nvmrc (20.11.0)
pnpm install       # installs the whole workspace
```

## 3. Environment variables

```bash
cp apps/mobile/.env.example apps/mobile/.env
```

Keys (all `EXPO_PUBLIC_*`, embedded in the bundle — never secrets):

| Var                     | Purpose                                                   | Notes                                                                                                                            |
| ----------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_API_URL`   | Backend base URL (**include `/api/v1`**)                  | iOS Sim: `http://localhost:3000/api/v1` · Android Emu: `http://10.0.2.2:3000/api/v1` · device: `http://<mac-LAN-ip>:3000/api/v1` |
| `EXPO_PUBLIC_DEV_TOKEN` | Optional dev access token so guarded calls work pre-login | Register against the API, copy `accessToken`. Unset → signed-out/error states                                                    |

You do **not** need a backend to see Welcome/onboarding/Home. For Wardrobe/Capture
data, run the API too: `pnpm --filter @persona/api dev` (needs its own `.env`).

## 4. Run the app

**Fastest path — Expo Go** (works for the current app; config-plugin permission
strings don't apply in Expo Go):

```bash
pnpm --filter @persona/mobile dev        # = expo start; then press i (iOS) or a (Android)
```

**Dev build** (custom native / real permission prompts — first run generates
`ios/`/`android/` via prebuild and compiles):

```bash
# iOS Simulator
pnpm --filter @persona/mobile exec expo run:ios

# Android Emulator (launch an AVD in Android Studio first)
pnpm --filter @persona/mobile exec expo run:android

# Physical device (USB)
pnpm --filter @persona/mobile exec expo run:ios --device
pnpm --filter @persona/mobile exec expo run:android --device
```

**Start only the dev server** (Metro), then choose a target:

```bash
pnpm --filter @persona/mobile dev        # press i / a / r (reload) / j (debugger)
```

Sanity check (no simulator needed): `pnpm --filter @persona/mobile build` runs a
full Metro bundle for both platforms.

## 5. Known gaps (not blocking a run)

- **No custom app icon / splash** — `app.json` sets none, so Expo uses blank
  defaults. Branded assets land with the official logo SVG (Design Review 0001).
- **No login yet** — set `EXPO_PUBLIC_DEV_TOKEN` for live data, or expect the
  signed-out/error states.

## 6. Troubleshooting

| Symptom                                       | Fix                                                                               |
| --------------------------------------------- | --------------------------------------------------------------------------------- |
| Stale bundle / weird module errors            | `pnpm --filter @persona/mobile exec expo start --clear`                           |
| "Unable to resolve module …"                  | reinstall: `pnpm install`; ensure you ran from the repo root                      |
| Port 8081 in use                              | `expo start --port 8082`, or kill the other Metro                                 |
| Android app can't reach the API               | use `http://10.0.2.2:3000/api/v1` (not `localhost`) in `.env`; restart Metro      |
| iOS app can't reach the API                   | ensure the API is running on `localhost:3000`; restart Metro after `.env` changes |
| Wardrobe shows "Sign in to see your wardrobe" | expected without `EXPO_PUBLIC_DEV_TOKEN`; set it to load data                     |
| Fonts look like the system face               | ensure `pnpm install` completed (bundles `@expo-google-fonts/inter`); reload      |
| `expo run:ios` fails at pods                  | `brew install cocoapods`; then `cd ios && pod install` (or re-run)                |
| Emulator/simulator won't launch               | open it once from Android Studio / Xcode, then re-run                             |
| Node/pnpm version mismatch                    | `nvm use` + `corepack prepare pnpm@9.15.9 --activate`                             |
| `.env` changes not picked up                  | stop Metro and restart (env is read at start)                                     |

When the app runs, follow
[docs/validation/0005-mobile-runtime-checklist.md](docs/validation/0005-mobile-runtime-checklist.md).
