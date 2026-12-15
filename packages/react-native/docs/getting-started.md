# Astryx React Native — getting started

For an engineer who has never seen this repository: install `@astryxdesign/react-native`, write JavaScript only, and
see it run as a **native build** of your own (Mac for iOS; Mac or Linux for Android).

The package is pre-1.0 (0.x): names can change between 0.x releases; a renamed or removed name keeps working
for one minor and is listed in its `CHANGELOG.md`. A passing build or test is not native-support,
accessibility, performance or device qualification; each component's page in the doc app labels its approximations
and gaps.

Contents: [1. Install](#1-install) · [2. Start an app](#2-start-an-app) · [3. Run it](#3-run-it) ·
[5. The API surface](#5-the-api-surface) · [Inside an organisation](#inside-an-organisation) · [`Intl` on device](#runtime-intl-on-device) ·
[6. Known issues and where to report](#6-known-issues-and-where-to-report) ·
Astryx in an Expo app (the `@astryxdesign/react-native-expo` package: its `docs/expo.md`) · [Custom themes](custom-themes.md)

## 1. Install

```sh
npm i @astryxdesign/react-native@canary      # with npm (never `latest` while 0.x)
pnpm add @astryxdesign/react-native@canary   # … with pnpm
yarn add @astryxdesign/react-native@canary   # … with yarn
```

- **Inside an organisation** the package may come from an internal registry under an alias; the exact line, the
  `.npmrc` and any login step are in your organisation's companion documentation
  ([below](#inside-an-organisation)). Your code imports `@astryxdesign/react-native` either way.
- **Tuned iOS Hermes (optional, Release only).** `@astryxdesign/hermes-engine-ios` is React Native's own Hermes
  built at `-O3` + ThinLTO. `create` lists it as an optional dependency at the version it pins, so a registry install
  gets it with nothing to add. `pod install` uses it only when its Hermes version is React Native's and its
  sha256 checks; otherwise Release keeps the stock engine. Opt out with `"astryx": {"ios": {"hermes": "stock"}}` in
  `package.json`, or `ASTRYX_HERMES=stock pod install` for one install.
- **Static Hermes compiler (optional, iOS Release only, macOS).** `@astryxdesign/shermes-macos` is a prebuilt `shermes`
  for React Native's Hermes version. With it installed (add
  `"optionalDependencies": {"@astryxdesign/shermes-macos": "260318099.0.4"}`, or under your registry's name for it),
  `pod install` turns Static Hermes on for Release builds without building the compiler; it checks the Hermes version
  and sha256 first. `ASTRYX_SHERMES_DIR` still wins; opt out with `ASTRYX_STATIC_HERMES=0 pod install`.
- **Peers.** `react >= 19` and `react-native >= 0.88.0 < 0.89.0` with the **New Architecture** on (there is no
  old-architecture path). `@react-native/virtualized-lists` is an optional peer at React Native's own version — React
  Native installs it, nothing to add; the chat transcript uses its list-context reset to be its own scroller inside
  another list. Nothing else: no navigation peer.
- **Built JavaScript with type declarations.** The package ships `lib/` (its `exports` point there, with `.d.ts`
  beside each module); the TypeScript sources ride along for an `@astryxdesign/source` export condition. Native code
  (the platform layer) is autolinked: `AstryxPlatform.podspec` on iOS, a Gradle module on Android. A capability's
  native code links only where your app opts in (section 2).
- **Node** 22.13 or later.
- **npm, pnpm or yarn.** All three are supported and tested — the release tests run a created app through each one
  (install, TypeScript, Jest, Metro, `preview bundle`); npm is the default. pnpm installs its strict
  `node_modules`, where an app reaches only the packages its `package.json` lists: everything the package writes into
  an app (`.astryx/entry.js`, the shells, the templates' configs) imports only the package itself or what the app
  declares. `create --package-manager pnpm` is one command, like npm: it writes `pnpm-workspace.yaml` with
  `minimumReleaseAgeExclude` for this package's scopes only (pnpm 11 holds back versions published less than a day
  ago, a release candidate among them; every other package keeps that default), copies the registry npm ran it with
  into the app's `.npmrc` (pnpm reads `registry=` from there, not from `npm_config_registry`), runs `pnpm install`
  and then `shell`. Adding the package to an app of your own with pnpm 11 the day a release candidate is published,
  list its scope the same way:

  ```yaml
  minimumReleaseAgeExclude:
    - '@astryxdesign/*'
  ```

  yarn: Yarn 1, or Yarn 2+ with the `node_modules` linker (`create` writes `.yarnrc.yml` with
  `nodeLinker: node-modules`; React Native does not run under Plug'n'Play).

- **Two packages, not more.** `@astryxdesign/react-native` is the open package; organisation-specific pieces ship as
  one platform extension beside it ([Inside an organisation](#inside-an-organisation)).

## 2. Start an app

An app on the platform is JavaScript only: the `ios/` and `android/` folders are **generated, never committed**, from an
`astryx` block in `package.json`.

### One command

```sh
npx -y --package @astryxdesign/react-native@canary astryx-react-native create my-app
cd my-app
npx astryx-react-native run ios                                # or: run android — the checks, the gems and pods, Metro, the build, the launch
```

With pnpm or yarn, name it: `create` installs with that manager, writes the shells after the install, and the app's README names its commands — one command, as with npm.

```sh
npx -y --package @astryxdesign/react-native@canary astryx-react-native create my-app --package-manager pnpm
cd my-app && pnpm exec astryx-react-native run ios
npx -y --package @astryxdesign/react-native@canary astryx-react-native create my-app --package-manager yarn
cd my-app && yarn astryx-react-native run ios
```

`run` does in one step what the manual form does: on a Mac, `cd ios && bundle install && bundle exec pod install && cd ..`
(the app's Gemfile puts CocoaPods and the pods in place, gems under `vendor/bundle`), then `npm run ios` (or
`npm run android`).

`npx --package` needs a reachable npm registry: npm resolves the manifest of every peer the
package declares (`react`, `react-native`; the optional ones too) before it runs the bin, so on a machine whose
registry is a mirror or unreachable the command waits on those fetches. Point npm at the registry you can reach
(`npm config set registry <url>`, or `--registry <url>` on the command), or warm the cache once online
(`npm cache add react@19 react-native@0.88`) and run with `--prefer-offline`. A package with no peers would not need
this, and this package keeps its peers on purpose.

`create <name> [--template starter|artifacts-lite|tabs|<showcase>] [--package-manager npm|pnpm|yarn] [--display-name <words>]
[--package <spec>] [--no-install] [--no-shell] [--dir <parent>]`. Defaults: the `starter` template (a two-screen stack
on the Astryx router; `tabs` is two drawn tabs and no stack; `artifacts-lite` is tabs inside a stack opening Markdown;
`starter` and `tabs` run on Android too, and `artifacts-lite` launches there, its document opening not yet checked), npm, the display name from the words of `<name>` ("my-app" → "My App", project and AppRegistry
name "MyApp"), the package at the version that ran `create`, the current folder as parent. A non-empty folder is
refused; `--no-install` implies `--no-shell`. It writes the project below, runs `npm install` (or `pnpm install`, or
`yarn install`) and the installed package's `shell`, so `ios/` and `android/` exist when it returns. Every hint the
CLI prints (`doctor`'s fixes, a missing package) names the app's own manager, read from its
lockfile or its `packageManager` field.
The showcase templates write one of the doc app's showcase apps as a working app, generated from the app's own
source and on the package's public API only: `assistant` (an AI chat helper), `camera` (a phone camera on the `camera`
capability, simulated where there is no camera), `calendar`, `chat`, `gallery` (a photo grid and a zoomable pager), `maps`
(a stylised map with a search and directions sheet), `music`, `notes-feed` (a two-column feed on native tabs),
`photo-feed`, `social-feed`, `text-feed` and `video` (a feed, a watch page and a mini player). `--template chat`
(`npx astryx-react-native create my-chat --template chat`): conversations with search and filters, a thread on `ChatLayout`, `ChatMessageList` and
`ChatComposer` with reactions in the context menu, a details page and a New message sheet with a `Tokenizer`, all on the
package's public API, under `src/showcase/apps/chat/` (the template's README lists the files), including the thread's
drags (timestamps on a leftward drag, swipe a bubble to reply) on the package's drag-ownership hooks.
Every template, the showcase ones and `starter`, `artifacts-lite` and `tabs` alike, ships in this package itself, so
`create` needs nothing more to install and no network for the template.
`npx astryx-react-native run ios|android` is the one build command (the generated shell checked, the machine checked,
the gems and the pods installed under the app when they are missing or stale, Metro, the build, the app on the
simulator or emulator; `--simulator`, `--device`, `--emulator`, `--configuration`/`--variant`, `--no-launch`,
`--dry-run` prints the plan; exit 1 with a hint when a check stops it, 2 when a tool fails, with its last lines).
`npx astryx-react-native apply` brings the config plugin's declarations into an app that keeps its own `ios/` and
`android/` projects (`--check` reports instead of writing). One more verb:
`npx astryx-react-native doctor` (Node, Xcode or JDK, the Android SDK, the registry). Inside a project
the bin is on the path: `npx astryx-react-native <verb>`; `npx astryx-react-native --help` lists the verbs your
installed version has.

> The manual steps below produce the same project, and show what `create` wrote.

### By hand

1. **`package.json`** — React Native 0.88's toolchain, the package (`"canary"`), and the `astryx` block the shell generator reads:

   ```json
   {
     "name": "my-app",
     "private": true,
     "scripts": {
       "start": "react-native start",
       "ios": "react-native run-ios",
       "android": "react-native run-android",
       "shell": "astryx-react-native shell",
       "check": "astryx-react-native shell --check"
     },
     "dependencies": {
       "@astryxdesign/react-native": "canary",
       "react": "19.3.0",
       "react-native": "0.88.0"
     },
     "devDependencies": {
       "@babel/core": "^7.25.2",
       "@babel/preset-env": "^7.25.3",
       "@babel/runtime": "^7.25.0",
       "@react-native-community/cli": "20.2.0",
       "@react-native-community/cli-platform-android": "20.2.0",
       "@react-native-community/cli-platform-ios": "20.2.0",
       "@react-native/babel-preset": "0.88.0",
       "@react-native/metro-config": "0.88.0",
       "@react-native/typescript-config": "0.88.0",
       "@types/react": "^19.2.0",
       "typescript": "^6.0.3"
     },
     "astryx": {
       "capabilities": ["navigation", "controls"],
       "shell": {
         "name": "MyApp",
         "displayName": "My App",
         "entry": "index",
         "version": "1.0",
         "build": 1,
         "localizations": ["en"],
         "ios": {"bundleIdentifier": "com.example.myapp"},
         "android": {"applicationId": "com.example.myapp"}
       }
     }
   }
   ```

   - `astryx.capabilities` is what native code links: `camera`, `controls` (native button, text field, date pickers,
     swipe row, drag snap, zoom pager), `media` (audio, video), `pdf`, `web` (web view), `navigation` (the
     iOS native stack and tab bar behind `./navigation`). Core — storage, files, network, haptics, clipboard, permissions,
     glass, symbols, the gesture views — is always on. A capability you did not list still imports and typechecks; its
     objects answer `isAvailable() === false` / `not-linked` and the components draw their fallback — except motion
     that runs only on the UI thread: without `controls`, BottomSheet and Toast rest at their stops and take
     no drag. `create` lists `navigation` and `controls`; `astryx-react-native doctor` fails when your source imports a
     component whose native half lives in a capability you left out, and names the line to add.
   - `astryx.shell` needs `name` (the Xcode project and scheme, the Gradle root project, the default AppRegistry
     module; letters and digits), `ios.bundleIdentifier` and `android.applicationId`. Everything else has a default:
     `entry` is `index`, `version` `1.0`, `build` 1, phone portrait only. Deep links go in `links`
     (`[{"scheme": "myapp"}]`), font files in `fonts` (globs), and `profiles.<name>` holds overrides a build picks with
     `--profile`. The typed description is `node_modules/@astryxdesign/react-native/platform/shell/manifest.d.ts`;
     unknown keys fail the run with the accepted list.
   - `permissions` (`camera`, `localNetwork`) holds the purpose strings a listed capability writes into Info.plist and
     the Android manifest.
   - Apps localized into languages with more plural forms than one/other (ru, pl, ar, cs, …) on an engine without
     `Intl.PluralRules` (Hermes) install an `Intl.PluralRules` polyfill, for example `@formatjs/intl-pluralrules`; when
     the app lists that package, the generated shell loads its polyfill and its rules for every language in
     `localizations`.

2. **Three config files** — React Native's defaults:

   ```js
   // babel.config.js
   module.exports = {
     presets: ['module:@react-native/babel-preset'],
     plugins: ['@astryxdesign/react-native/babel'],
   };
   ```

   The plugin is the package's import rewrite: without it every import from `@astryxdesign/react-native` bundles the
   whole catalog (Metro has no tree shaking); with it an app bundles the modules it names ("Bundle size", section 5).

   ```js
   // metro.config.js
   const {
     getDefaultConfig,
     mergeConfig,
   } = require('@react-native/metro-config');
   module.exports = mergeConfig(getDefaultConfig(__dirname), {});
   ```

   ```json
   // tsconfig.json
   {
     "extends": "@react-native/typescript-config",
     "include": ["index.js", "src"]
   }
   ```

   No `paths` are needed: every entry of the package resolves through its `exports` map.

3. **`index.js`** — the entry: React Native's registration, with the app root around your app:

   ```js
   import React from 'react';
   import {AppRegistry} from 'react-native';
   import {AstryxAppRoot} from '@astryxdesign/react-native';
   import {App} from './src/App';

   function Root() {
     return (
       <AstryxAppRoot>
         <App />
       </AstryxAppRoot>
     );
   }

   AppRegistry.registerComponent('MyApp', () => Root);
   ```

   The name is `astryx.shell.name`.

4. **`src/App.tsx`** — one root, your screens:

   ```tsx
   import React from 'react';
   import {Button, Text} from '@astryxdesign/react-native';
   import {
     NavigationRoot,
     useNavigationOptions,
   } from '@astryxdesign/react-native/navigation';
   import {
     ScreenScroll,
     createStack,
   } from '@astryxdesign/react-native/unstable/navigation';
   import type {StackScreenProps} from '@astryxdesign/react-native/unstable/navigation';

   type RootStack = {Home: undefined; Item: {id: string}};
   const Stack = createStack<RootStack>();

   function HomeScreen({navigation}: StackScreenProps<RootStack, 'Home'>) {
     return (
       <ScreenScroll>
         <Text>Hello from Astryx</Text>
         <Button
           label="Open item 42"
           onClick={() => navigation.navigate('Item', {id: '42'})}
         />
       </ScreenScroll>
     );
   }

   function ItemScreen({route}: StackScreenProps<RootStack, 'Item'>) {
     return (
       <ScreenScroll>
         <Text>{`Item ${route.params?.id}`}</Text>
       </ScreenScroll>
     );
   }

   export function App() {
     const nav = useNavigationOptions();
     return (
       <NavigationRoot>
         <Stack.Navigator render="system" screenOptions={nav.stack}>
           <Stack.Screen
             name="Home"
             component={HomeScreen}
             options={{title: 'Home'}}
           />
           <Stack.Screen
             name="Item"
             component={ItemScreen}
             options={{title: 'Item'}}
           />
         </Stack.Navigator>
       </NavigationRoot>
     );
   }
   ```

   A pressable takes `onPress` (React Native's name) or `onClick` (core Astryx's): the same press; with both, `onPress`
   runs.

   `AstryxAppRoot` (in `index.js`) composes the providers in the documented order — native hosts, host services, theme,
   insets, layers; every prop is optional (`theme={neutralTheme}`, `mode="system"`, `fonts`, `insets`).
   `./navigation` is the Astryx router (its names are the ones navigation code already uses):
   `render="system"` on iOS is the platform's own native stack and tab bar (list `navigation` in `capabilities`); leave
   `render` unset to draw the library's header and tab bar. Android registers its native stack and tab bar hosts too
   (the same `navigation` capability; `render="system"` checked on an Android emulator); native presentation (form sheets, full-screen modals) and the scroll edge effect
   stay iOS-only, so on Android a modal route draws the library's modal. Without the capability linked, `createStack`
   and system tabs throw at first render on either platform, naming the config line. The router's quick start and API reference are in the package's
   `src/navigation/README.md`; the exact props of every component are in the doc app's **Components** tab, with
   examples and code.

5. **Generate the shells**, then run:

   ```sh
   npx astryx-react-native shell            # writes ios/ and android/ from package.json
   npx astryx-react-native shell --check    # later: proves nothing in ios/ or android/ was hand-edited
   ```

   `shell --help` lists the rest: `--platform ios|android`, `--profile <name>`, `--ensure` (write what is missing, check
   what is there), `--save-lock`. Generation is pure — two machines generate byte-identical folders — and files the
   generator does not know are removed from those folders, build output aside.

## 3. Run it

```sh
npx astryx-react-native run ios     # or: run android — everything below in one command (Metro, the pods, the build, the launch)
npm start              # Metro (leave it running)
npm run ios            # Mac: Xcode; builds Debug for the simulator (after `cd ios && bundle install && bundle exec pod install`, once)
npm run android        # Mac or Linux: JDK 17 + Android SDK; builds Debug for the connected device or emulator
```

|                            | iOS                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Android                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Machine                    | macOS with Xcode; CocoaPods through the app's Gemfile (`cd ios && bundle install && bundle exec pod install`: Ruby 3.1+ and Bundler, the gems under `vendor/bundle`), or a CocoaPods of your own; `npx astryx-react-native run ios` does it when the pods are missing or stale. The pods build React Native's core from source by default; `"astryx": {"ios": {"prebuiltCore": true}}` in `package.json` (the key path is `astryx.ios.prebuiltCore`, not under `shell`; or `prebuilt_core: true` in a hand-kept Podfile helper line) opts into the prebuilt core — faster clean builds, but it can freeze a Release app that unmounts a long list | macOS or Linux with JDK 17 and the Android SDK (`ANDROID_HOME`); `minSdk 24`      |
| Debug build                | Metro's development bundle: Fast Refresh for your code **and** the package's JavaScript (it is source-only)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | the same                                                                          |
| Release build              | `main.jsbundle` compiled in; Hermes bytecode                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | the Gradle plugin bundles; Hermes                                                 |
| What a native change needs | a new build (`bundle exec pod install` again when the Podfile changed): a capability added to `astryx.capabilities`, a package version with new native code                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | a new Gradle build (the capability set is a Gradle property the generator writes) |

**Generated vs committed.** `ios/` and `android/` are generated: `.gitignore` them (`create` writes `node_modules/`,
`ios/`, `android/`, `.astryx/`). After `shell` regenerates `ios/`, run `bundle exec pod install` there again where the Podfile changed. Commit `package.json`,
your JavaScript, and the `shell/` folder the app owns — `shell/ios/<Icon>.appiconset`, `shell/ios/LaunchScreen.storyboard`,
`shell/ios/PrivacyInfo.xcprivacy`, `shell/android/res/` (launcher icons), your fonts, and **`shell/ios/Podfile.lock`**: the
generator copies it into a fresh `ios/`; after an intentional `pod update` or a package bump that changed it, run
`npx astryx-react-native shell --save-lock` to make the new lock the committed one (until then `shell --check` reports
the difference). The generated `AppDelegate.swift`, `SceneDelegate.swift`, `MainActivity.kt` and `MainApplication.kt`
are subclasses of the package's shell classes with no logic of their own (`MainApplication.kt` only hands over the
two classes React Native's Gradle plugin generates), so there is no per-app native code to maintain. Signing, the
team id, the build number and the Metro port are build-time settings (`xcodebuild DEVELOPMENT_TEAM=… CURRENT_PROJECT_VERSION=N`,
`-PastryxVersionCode=N`), never generated; the Android Debug build signs with React Native's public sample key, never a
production key.

The package is written for a bundle newer than its binary: JavaScript ahead of the native side never crashes, it reports
`not-linked`, `no-native-view` or `unsupported` and draws the fallback. The platform README's "Boundaries" page lists
what Fast Refresh covers and what needs a rebuild.

**Tests.** A Jest config on React Native 0.88's preset (`@react-native/jest-preset`; the older `preset: 'react-native'`
name fails there) installs the package's setup file, which starts every test with the native side absent (the library
draws its fallbacks; `./testing` scripts the native side):

```js
// jest.config.js
module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['@astryxdesign/react-native/testing/jest-setup'],
};
```

The package ships built JavaScript, so no `transformIgnorePatterns` entry is needed for it; a test that draws a themed
icon, or code that spreads or enumerates an icon table, still needs `@astryxdesign` in the transform allow list (the
PNG masks): `transformIgnorePatterns: ['node_modules/(?!(@astryxdesign|(jest-)?react-native|@react-native(-community)?)/)']`.

## 5. The API surface

One package, one `exports` map. Import from the root first; the subpaths are what the components are built on and what
you reach for a capability no component covers.

| Entry                                                                             | What                                                                                                                                                                                                                                                                                                                                                                           | Promise                                 |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| `.` (`@astryxdesign/react-native`)                                                | components (Button, Card, List, Selector, Switch, Tabs, BottomSheet, Dialog, Markdown and about 200 more), themes, hooks, `AstryxAppRoot`, host services, insets, the platform core (`AstryxPlatform`, `AstryxPlatformInfo`, results, permissions, haptics, clipboard, action sheet, file picker, core views, `usePlatformStatus`)                                             | public                                  |
| `./navigation`                                                                    | the Astryx router: `createTabs`, `NavigationRoot`, hooks, linking, persistence, Android back; native stack and tabs (form sheets, full-screen modals and the scroll edge effect iOS-only)                                                                                                                                                                                      | public                                  |
| `./unstable/navigation`                                                           | the stack navigator's whole API: `createStack`, `StackOptions` and the stack option helpers (`stackOptions`, `sheetOptions`, …), `StackHeader` and its parts, `ScreenView`, `ScreenScroll`, `useScreenScrollProps`, `useScreenContentStyle`, `StackActions`, `stackRouter` and the stack screen types; they move to `./navigation` when the web's `NavigationStack` leaves Lab | experimental: may change in any release |
| `./storage`                                                                       | storage, files                                                                                                                                                                                                                                                                                                                                                                 | public                                  |
| `./camera`, `./controls`, `./media`, `./microphone`, `./pdf`, `./photos`, `./web` | the opt-in capabilities (native code only where `astryx.capabilities` lists them)                                                                                                                                                                                                                                                                                              | public                                  |
| `./theme`, `./styles`, `./i18n`                                                   | theme objects (`ASTRYX_THEMES`: Neutral, Stone, Matcha, Gothic, Chocolate, Butter, Y2K, iOS Default), style helpers, strings                                                                                                                                                                                                                                                   | public                                  |
| `./markdown`                                                                      | the parser the `Markdown` component draws from: `parseMarkdownDocument`, `parseMarkdownInline`, the block and inline types, `isAcceptedHref` / `isAcceptedImageSource`                                                                                                                                                                                                         | public                                  |
| `./babel`, `./babel/config`                                                       | tooling for the app's build (internal use, not an app API): the import rewrite: a Babel plugin for the app's `babel.config.js` that turns each named import of the root into imports of the declaring modules (options `root`, `map`, `packageDir`, `strict`); "Bundle size" below                                                                                             | public                                  |
| `./testing`, `./testing/jest-setup`                                               | Jest fakes of the native side (`mock<Noun>`, `mock<Entry>Capability`, the contract suites); never in a release bundle                                                                                                                                                                                                                                                          | public                                  |
| `./declarations`, `./declarations/*`, `./internal/config-plugin`                  | tooling (internal use, not an app API): the per-capability host declarations and the config plugin's internals, read by the CLI and the config plugin                                                                                                                                                                                                                          | public                                  |
| `./shell`                                                                         | what the generated pre-entry (`.astryx/entry.js`) imports before the app's entry: the font registry                                                                                                                                                                                                                                                                            | public                                  |
| `./cli`                                                                           | the command line as a module                                                                                                                                                                                                                                                                                                                                                   | public                                  |
| `./package.json`                                                                  | the package manifest                                                                                                                                                                                                                                                                                                                                                           | public                                  |
| `./host`                                                                          | host implementers only (internal use, not an app API): the seams a host that implements the native side builds on                                                                                                                                                                                                                                                              | internal: no compatibility promise      |
| `./internal`, `./contract`                                                        | the doc site's internals                                                                                                                                                                                                                                                                                                                                                       | internal: no compatibility promise      |

**Where the reference lives** (all inside `node_modules/@astryxdesign/react-native/` once installed):

- `README.md` — the short form of this page: install, start, first component, tests, entries.
- `platform/README.md` — the native platform: capabilities and host declarations, install, the generated app shells
  and the `astryx.shell` manifest, the result vocabulary, every object (`AstryxStorage`, `AstryxFiles`…) and view (`CameraView`, `PdfView`, `NativeWebView`, `NativeButton`…) with its API block and
  revision history, `./testing`.
- `platform/docs/boundaries.md` — what Fast Refresh covers, what needs a rebuild.
- `platform/docs/extensions.md` — platform extensions (your own native modules on the platform's rules).
- `docs/custom-themes.md` — your own theme: define it from a built-in one, apply it, runtime tokens, Astryx web
  themes, component overrides, light and dark, and what reaches the system chrome.
- `src/navigation/README.md` — the router.
- `CHANGELOG.md` — every rename and removal with its replacement; `docs/accepted-gaps.md` — the gaps accepted against
  each component's OS counterpart.
- The **doc app** itself is the live catalog: its Components tab shows every component with its examples and code.

### Bundle size

Metro has no tree shaking: a module an import names is bundled whole, and the package root re-exports every component,
theme and host. The import rewrite (`@astryxdesign/react-native/babel`; `plugins: ['@astryxdesign/react-native/babel']` in `babel.config.js`, which `create` writes and `doctor` checks) rewrites named imports of the root to
the declaring modules — `import {Button, neutralTheme} from '@astryxdesign/react-native'` becomes one import of
`Button`'s module and one of `neutralTheme`'s, inside the installed package — so an app pays for what it names. A name
the rewrite does not know stays on the root import (correct, heavier); `strict: true` in the plugin's options fails the
build on one instead — keep it off in a project whose TypeScript or Flow setup lets a type be imported without the
`type` keyword (`onlyRemoveTypeImports`), since such a name reaches the plugin as a value it does not know. Type
imports, `import * as`, `export * from`, default imports and the subpaths (`./navigation`, `./storage`, …) are left
alone: they are already narrow. The rewritten imports are paths into the installed package relative to the importing
file (`../node_modules/@astryxdesign/react-native/…`: the `node_modules/@astryxdesign/react-native` above the file, a
`file:` install's symlink kept, so the path stays inside your project; else the package the plugin ships in), which
keeps the output free of your project's absolute location — Metro's transform cache is keyed on content and
project-relative path, and a moved project or a second project with the same file must not be served another
location's paths. A workspace whose bundler resolves the package to another copy passes that directory as the plugin's
`packageDir` option (the one your bundler resolves `@astryxdesign/react-native` to), so the library loads once; when the
package is reached only through the plugin's own folder (no `node_modules/@astryxdesign/react-native` above the file), a
Metro config with its own `watchFolders` must include that folder. The targets are the files the package's own `exports` resolve
to: an installed package carries compiled JavaScript under `lib/` and its `exports` point there, so the rewrite targets
`lib/` (the same files the root and the subpaths load — one copy of everything); a bundler configured with the
`@astryxdesign/source` condition, which loads the TypeScript sources instead, passes `target: 'source'` to the plugin. Measured on a one-button app (iOS, release, minified): 3,146,811 bytes without the line,
1,330,352 with it; the package holds both numbers in `bundle-budgets.json`, checked by its own gate.

### Host services

`AstryxAppRoot`'s `hostServices` fills the services the host app owns; each one it leaves out keeps its default, and no
default sends data off the device or writes a file:

| Service       | Default                                                                              | The library reads it                        |
| ------------- | ------------------------------------------------------------------------------------ | ------------------------------------------- |
| `logger`      | warnings and errors to the console in development, nothing in release; debug nowhere | yes: a failed link open                     |
| `flags`       | the caller's fallback                                                                | no                                          |
| `analytics`   | every event dropped                                                                  | no                                          |
| `links`       | React Native's `Linking`                                                             | yes: an `href` with no `LinkProvider` above |
| `share`       | React Native's `Share` (text and a URL)                                              | no                                          |
| `performance` | the global `performance`                                                             | no                                          |

```tsx
<AstryxAppRoot
  hostServices={{
    logger: myLogger, // {debug, warn, error}(scope, message, data?)
    analytics: {event: (name, params) => myAnalytics.track(name, params)},
  }}>
  <App />
</AstryxAppRoot>
```

A `HostServicesProvider` lower in the tree fills services for its subtree and inherits the rest; `useHostServices()`
reads them.

## Inside an organisation

An organisation may provide its own companion package for the parts that depend on its infrastructure (an internal
package registry, app distribution, login hosts). Nothing in this package depends on one; if your organisation has
one, its documentation has the install line and the distribution steps.

## Runtime: `Intl` on device

React Native 0.88 ships Hermes, whose `Intl` is smaller than Node's or a browser's. Astryx components only call what
the engine has and fall back where it doesn't (plural words from the catalog, relative times in English, ranges joined
with an en dash), and the package's source check fails any library call of a missing member that isn't guarded. If
your app uses `Intl` directly, guard the members below the same way (`typeof Intl.PluralRules === 'function'`) or ship
a polyfill; the table is generated from the package's runtime contract (`platform/contracts/runtime.json`, measured on
device) and `contracts.json` carries it as `runtime:Intl`.

| Intl member                              | iOS      | Android  |
| ---------------------------------------- | -------- | -------- |
| `Intl.Collator`                          | required | required |
| `Intl.DateTimeFormat`                    | required | required |
| `Intl.DateTimeFormat.formatRange`        | absent   | absent   |
| `Intl.DateTimeFormat.formatRangeToParts` | absent   | absent   |
| `Intl.DateTimeFormat.formatToParts`      | required | required |
| `Intl.DisplayNames`                      | absent   | absent   |
| `Intl.ListFormat`                        | absent   | absent   |
| `Intl.Locale`                            | absent   | absent   |
| `Intl.NumberFormat`                      | required | required |
| `Intl.NumberFormat.formatRange`          | absent   | absent   |
| `Intl.NumberFormat.formatRangeToParts`   | absent   | absent   |
| `Intl.NumberFormat.formatToParts`        | absent   | required |
| `Intl.PluralRules`                       | absent   | absent   |
| `Intl.RelativeTimeFormat`                | absent   | absent   |
| `Intl.Segmenter`                         | absent   | absent   |
| `Intl.getCanonicalLocales`               | required | required |
| `Intl.supportedValuesOf`                 | absent   | absent   |

"required": the package relies on it and the engine has it; "absent": the engine lacks it and the package never calls
it unguarded. The library reads plural categories from `Intl.PluralRules` when the engine has it (or the app installs a polyfill
such as `@formatjs/intl-pluralrules/polyfill`), else from a one/other split (right for English and languages
like it; a development build warns once for any other language). On iOS, `DateTimeFormat.formatToParts` exists but its part types are unreliable in multi-literal
patterns, so don't rely on `type` there.

## 6. Known issues and where to report

Known issues:

- **Android is behind iOS.** Native presentation (form sheets, full-screen modals) and the scroll edge effect are
  iOS-only. Android health work (the PDF view's shared executor and cache, JVM unit tests as a gate) is in
  progress.
- **Keyboard dock on iPad**: verified for tall and grown sheets and the no-keyboard case; the returning release is
  still being verified.
- **A large title on an opaque coloured bar with a coloured title paints no glyphs** (the element tree has the title).
  No product route of the doc app does that; a fix is in progress.
- **Hosted projects need the current host app build for the native bar**: on older builds a project on the Astryx
  router renders without the navigation bar and back button, and `requires` cannot see a view the host withholds by
  policy (the package's host check reads the served-component list; the app build has to report it).
- **`shell --check --if-present`** reads a stale, ignored `ios/` or `android/` build folder as a present shell; the fix
  is in review. `shell --check` without the flag is unaffected.
- **Bundle size**: a one-`Button` app bundles about 2.25 MB more JavaScript and 396 assets than a bare React Native
  app (the icon sets of every theme ride along; the neutral theme's alone is 393 PNG files, 343 KB). Build-time icon
  generation and lazier entries are planned.

**Report a problem** through the channel that gave you the package (the package has no public home yet); include the
package version (`npm ls @astryxdesign/react-native`),
the platform, and the smallest project that shows it.
