# 0005 — Mobile

Status: Living document · Milestone: M0 (Engineering Foundation)

The Persona client is an **Expo / React Native / TypeScript** app. This document
describes its stack, folder structure, state model, and the monorepo/Metro/
NativeWind wiring. The governing idea: **the client is thin.** It expresses
intent and renders; it never combines business logic.

## Stack

| Concern          | Choice                                         | Notes                                              |
| ---------------- | ---------------------------------------------- | -------------------------------------------------- |
| Runtime          | Expo SDK 52, React Native 0.76.5, React 18.3.1 | New Architecture enabled (`newArchEnabled: true`). |
| Language         | TypeScript (strict)                            | Config from `@persona/tsconfig/react-native`.      |
| Navigation       | React Navigation — native-stack                | Type-safe route maps.                              |
| Server state     | TanStack Query                                 | The only place server data lives.                  |
| UI / local state | Zustand                                        | Ephemeral, client-only state.                      |
| Forms            | React Hook Form                                | Controlled, validated form state.                  |
| Styling          | NativeWind (Tailwind for RN)                   | Theme mirrors `@persona/ui` tokens.                |
| UI primitives    | `@persona/ui`                                  | Design tokens + shared components.                 |

Only the locked stack is used; no additional libraries are introduced without an
ADR (see [0013](./0013-rfcs.md)).

## Folder structure

The app is **feature-first** (principle 9 in [0001](./0001-foundation.md)). Code
is organized by what it does for the product, not by technical layer.

```
apps/mobile/
├── App.tsx? (entry via index.ts → src/App.tsx)
├── index.ts                 # registers the root component
├── app.json                 # Expo config (name, scheme, bundle ids)
├── babel.config.js           # Expo + NativeWind babel pipeline
├── metro.config.js           # monorepo-aware Metro + NativeWind
├── tailwind.config.js        # NativeWind theme (mirrors @persona/ui tokens)
├── global.css                # Tailwind entry, imported once in App.tsx
└── src/
    ├── App.tsx               # composition root: providers + navigator only
    ├── providers/            # global provider stack (app-providers.tsx)
    ├── navigation/           # navigators + type-safe route maps
    ├── lib/                  # cross-cutting clients (query-client.ts, api client)
    ├── screens/              # route-level screens (e.g. home/home.screen.tsx)
    ├── features/             # feature modules: hooks, state, components, api calls
    └── components/           # shared, presentational, feature-agnostic components
```

Responsibilities:

- **`providers/`** — the global provider stack in one place, so cross-cutting
  dependencies are explicit. Order matters: `SafeAreaProvider` →
  `QueryClientProvider` → `NavigationContainer`.
- **`navigation/`** — navigators and the `RootStackParamList` route type. Routes
  are typed; screen params are never `any`.
- **`lib/`** — shared clients and configured singletons (the TanStack Query
  client today; the HTTP/agent client next). Not a utility dumping ground.
- **`screens/`** — thin route-level components. A screen wires a feature's hooks
  to layout; it holds no business logic.
- **`features/`** — the primary unit of the app. A feature (e.g. `wardrobe`,
  `recommendation`) owns its query/mutation hooks, its Zustand slices, its
  components, and its calls into the API. Features do not import each other's
  internals.
- **`components/`** — presentational, feature-agnostic building blocks. When a
  primitive is broadly reusable it graduates to `@persona/ui`.

In M0 the app ships a single placeholder `HomeScreen` that proves the foundation
renders end-to-end (workspace UI package, NativeWind, navigation, safe areas).
Product features begin in Sprint 2.

## State management

Persona draws a hard line between two kinds of state. Conflating them is the
most common source of client complexity, so the split is a rule, not a
preference.

| Kind                 | Owner              | Examples                                                                | Rule                                                                                                             |
| -------------------- | ------------------ | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Server state**     | **TanStack Query** | today's recommendation, wardrobe items, profile                         | Anything that originates from the API. Cached, revalidated, and invalidated by Query. Never copied into Zustand. |
| **UI / local state** | **Zustand**        | onboarding step, sheet open/closed, selected tab, optimistic UI toggles | Ephemeral, client-only state that does not come from the server.                                                 |

Consequences:

- The server is the source of truth for domain data; the client mirrors it via
  Query and does not maintain a parallel store of it.
- Mutations go through Query mutations and invalidate the relevant query keys;
  the UI reacts to the refreshed cache.
- Form state is owned by React Hook Form; on submit it produces a payload that a
  Query mutation sends. Forms do not write to Zustand or Query cache directly.

The shared Query client lives in `src/lib/query-client.ts` with conservative
defaults (`staleTime: 30s`, `retry: 1`) tuned as real queries land.

## Thin client

The client **never combines business logic.** Concretely:

- It does not decide _how_ to build a recommendation, rank outfits, or resolve
  context. That is Persona Core's job (see [0003](./0003-architecture.md)).
- For reasoning flows it sends an intent (`{ intent: 'prepare_my_day',
payload }`) to `POST /agent` and renders the returned blocks. The response is
  render-ready; the client maps blocks to components, it does not compute them
  (see [0009](./0009-api.md)).
- For CRUD it calls REST endpoints and lets TanStack Query manage the cache.
- Domain contracts (`@persona/shared`, `@persona/types`) are imported so request
  and response shapes are validated against the same source the backend uses —
  no drift, no duplicated shapes.

This keeps the app replaceable and testable: business behavior can change on the
server without shipping a new binary.

## Offline-ready posture

The MVP is not offline-first, but the architecture is offline-_ready_:

- TanStack Query caches server responses, so a previously fetched recommendation
  renders without a network round-trip.
- Zustand UI state is local by construction.
- Mutations are structured so that queueing/retry (and later persistence of the
  cache) can be added without restructuring features.

Full offline sync is backlog, not MVP.

## Monorepo, Metro, and NativeWind wiring

Running React Native inside a pnpm workspace requires deliberate Metro
configuration, and NativeWind layers on top of it. Both are already wired; this
section explains _why_ so the config is maintainable.

### Metro (`apps/mobile/metro.config.js`)

Two things must be true in a pnpm monorepo:

1. **Metro must watch the repo root**, so it can resolve workspace packages
   (`@persona/ui`, `@persona/shared`, `@persona/types`) from source:
   `config.watchFolders = [workspaceRoot]`.
2. **Metro must resolve modules from both node_modules trees** — the app's and
   the root's — because pnpm hoists shared dependencies to the root:
   ```js
   config.resolver.nodeModulesPaths = [
     path.resolve(projectRoot, 'node_modules'),
     path.resolve(workspaceRoot, 'node_modules'),
   ];
   ```
   Hierarchical lookup stays enabled (`disableHierarchicalLookup = false`).

NativeWind is applied last: `module.exports = withNativeWind(config, { input:
'./global.css' })`.

### NativeWind (babel + tailwind + css)

- **Babel** (`babel.config.js`): the Expo preset is configured with
  `jsxImportSource: 'nativewind'` and the `nativewind/babel` preset, which
  enables the `className` prop on React Native components.
- **Tailwind** (`tailwind.config.js`): uses `nativewind/preset`; `content`
  scans the app source **and** `../../packages/ui/src` so classes used by the UI
  package are compiled. The theme (`ink`, `ivory`, `bronze`, 20px `xl` radius,
  `Geist` font) **mirrors** `@persona/ui` `tokens.ts`. Tokens remain the single
  source of truth; values are inlined here only because this CJS config cannot
  import the TypeScript token module (see [0008](./0008-design-system.md)).
- **CSS entry** (`global.css`): the Tailwind entry, imported exactly once in
  `src/App.tsx`.

### Environment

The app reads its API base URL from `EXPO_PUBLIC_API_URL` (default
`http://localhost:3000/api/v1`; Android emulators must use `http://10.0.2.2:3000/api/v1`).
Copy `apps/mobile/.env.example` → `.env`. Expo public env vars are the only
client-visible configuration; no secrets are ever shipped to the client (see
[0010](./0010-security.md)).

## Workflow: Expo managed + development builds (CNG)

Persona uses the **Expo managed workflow with prebuild / development builds**
(Continuous Native Generation) — **not** bare React Native CLI, and Expo Go only
for throwaway JS-only checks.

- **No `ios/` or `android/` in git.** Native projects are generated on demand by
  `expo prebuild` from `app.json` + config plugins (`expo-font`,
  `expo-image-picker`, …). This keeps SDK upgrades declarative (edit config, not
  hand-merged native files) — sustainable for a small team.
- **Development builds** (a custom dev client) are the canonical run target
  because we use config-plugin native config (permission strings, New
  Architecture) and will add native modules Expo Go can't ship (push/FCM, secure
  storage, haptics). Adding native = a config plugin, never an eject to bare.
- **EAS Build/Submit** is the intended path for shared dev builds, CI, and store
  delivery (aligns with [0020](./0020-release-strategy.md)); `eas.json` +
  `expo-dev-client` are added when we cut the first shared build.

Why this fits Persona long-term: it preserves the "everything replaceable,
minimal custom native" principle — native capability enters through versioned,
declarative plugins; upgrades stay config-driven; and the single TS/Expo stack
holds without a bare native project to hand-maintain.

## Running the app

Prereqs: Node + `pnpm install` at the repo root; **iOS** needs macOS + Xcode +
CocoaPods; **Android** needs Android Studio (SDK + an AVD) + JDK. Point the app
at the API with `EXPO_PUBLIC_API_URL` (LAN IP for physical devices).

```bash
# iOS Simulator — builds a dev client, generates ios/ via prebuild, launches
pnpm --filter @persona/mobile exec expo run:ios

# Android Emulator — start an AVD in Android Studio first, then:
pnpm --filter @persona/mobile exec expo run:android

# Physical device (dev build over USB)
pnpm --filter @persona/mobile exec expo run:ios --device      # pick the connected iPhone
pnpm --filter @persona/mobile exec expo run:android --device  # USB debugging on

# After a dev build is installed, iterate on JS with the dev-client Metro:
pnpm --filter @persona/mobile exec expo start --dev-client     # press i / a, or scan on device

# Expo Go (JS-only, quick checks; config-plugin permissions do NOT apply):
pnpm --filter @persona/mobile exec expo start                  # press i / a
```

For a device or a teammate's machine, prefer an **EAS development build**:
`eas build --profile development --platform ios|android`, install it, then
`expo start --dev-client`.

## Slice validation rule

Every mobile slice must be **run on at least one simulator (iOS or Android)** and
any runtime issues fixed **before the slice is considered complete** — typecheck

- lint + a green `expo export` bundle are necessary but not sufficient. The
  `expo export` bundle (`pnpm --filter @persona/mobile build`) is the automated
  proxy run in CI-like checks; the simulator run is the acceptance gate.
