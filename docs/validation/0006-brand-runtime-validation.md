# Validation 0006 — Brand Runtime Validation

Status: **iOS PASS · Android blocked (environment)** · Date: 2026-07-21

Runtime validation of the production brand kit ([`/brand`](../../brand),
design 0008) on a **development build** (not Expo Go — Expo Go shows its own
icon/splash, so it cannot validate branding).

## Environment

| Field    | Value                                                                     |
| -------- | ------------------------------------------------------------------------- |
| Platform | iOS                                                                       |
| Device   | iPhone 17 Pro — iOS Simulator (Xcode 26)                                  |
| Build    | Dev build `com.persona.app`, `expo run:ios` (Expo SDK 52, New Arch)       |
| Result   | Build **Succeeded** (0 errors); app icon + splash generated from `/brand` |

> **Android:** could not be built here — this machine has **no Android SDK,
> emulator, `adb`, or JDK** (`ANDROID_HOME` unset). Android validation is
> deferred; see the "Android — deferred" section for the exact commands.

## Results (iOS)

| #   | Item                       | Screenshot                                                                               | Result         | Notes                                                                              |
| --- | -------------------------- | ---------------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------------- |
| 1   | **App icon**               | [app-icon.png](./assets/0006-brand/app-icon.png)                                         | ✅ Pass        | Gold mark on dark tile on the springboard; legible, premium.                       |
| 2   | **Splash screen**          | [splash.png](./assets/0006-brand/splash.png)                                             | ✅ Pass        | Gold mark centered on `#0B0B0D`, `contain`. Caught at launch.                      |
| 3   | **Adaptive icon**          | —                                                                                        | ⏸ N/A (iOS)    | Android-only surface. Asset + config ready; verify on Android.                     |
| 4   | **Favicon (web)**          | —                                                                                        | ⏸ Not run      | Web target not built here. Asset + `web.favicon` config ready.                     |
| 5   | **Safe areas**             | [welcome.png](./assets/0006-brand/welcome.png), [home.png](./assets/0006-brand/home.png) | ✅ Pass        | Status-bar clearance + bottom inset (tab bar) respected.                           |
| 6   | **Dark theme consistency** | all                                                                                      | ✅ Pass        | `#0B0B0D` ground throughout; light status bar; no white flashes.                   |
| 7   | **Typography rendering**   | [welcome.png](./assets/0006-brand/welcome.png)                                           | ✅ Pass        | Inter (interim) renders; weights/tracking correct. Satoshi pending.                |
| 8   | **Brand colors**           | [home.png](./assets/0006-brand/home.png)                                                 | ✅ Pass        | Ivory text, champagne-gold accent (badge, sparkle, checks).                        |
| 9   | **Status colors**          | —                                                                                        | ⚠ Not surfaced | `colors.status` defined; not yet used in any screen (no success/warning/error UI). |
| 10  | **Navigation**             | [navigation.png](./assets/0006-brand/navigation.png)                                     | ✅ Pass        | Bottom shell Home·Wardrobe·＋·Insights·Profile; active state; ＋ raised.           |
| 11  | **Welcome screen**         | [welcome.png](./assets/0006-brand/welcome.png)                                           | ✅ Pass        | Sparkle + PERSONA wordmark + tagline + ivory Get Started pill.                     |
| 12  | **Home screen**            | [home.png](./assets/0006-brand/home.png)                                                 | ✅ Pass        | Greeting + date, Today's Persona + gold badge, hero, reasons.                      |
| —   | **Wardrobe** (extra)       | [wardrobe.png](./assets/0006-brand/wardrobe.png)                                         | ✅ Pass        | Header + filter chips + correct error state (no backend running).                  |

## Recommended fixes

**None blocking.** No branding defect surfaced during runtime. Non-blocking
follow-ups (already tracked in design 0008, not part of this milestone):

- Surface `colors.status` when success/warning/error UI is built (item 9).
- Swap Inter → **Satoshi** once licensed (item 7).
- Validate adaptive icon + web favicon on their platforms (items 3, 4).

## Android — deferred (environment-blocked)

Not runnable on this machine (no Android SDK/emulator/JDK). To validate on a
machine with Android Studio installed:

```bash
# emulator running, then:
pnpm --filter @persona/mobile exec expo run:android
```

Verify: adaptive icon (launcher mask), splash, dark theme, typography, nav,
Welcome, Home. The same `/brand` assets + `app.config.js` feed both platforms,
so parity is expected.

## Outcome

- **iOS branding: PASS** — app icon, splash, and all screens validated on the
  real dev build; no fixes required.
- **Branding milestone: closed on iOS.** Android runtime validation is deferred
  to a machine with the Android SDK (assets/config are platform-shared and ready).
- No UI/navigation/branding behavior was changed for this validation (temporary
  route overrides used to reach Home/Wardrobe were reverted).
