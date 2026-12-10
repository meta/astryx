# Astryx in an Expo app

An Expo app uses Astryx the same way a bare React Native app does: the **Astryx router** (`./navigation`: stacks,
tabs, linking) owns the root, the URLs and back handling, and the screens are **Astryx components**. Expo keeps the
toolchain: the SDK, the config plugins and `expo prebuild`. An app on Expo Router drops it as its routes move.

Expo support is its own package, `@astryxdesign/react-native-expo`, installed beside the library (any library version
its peer range allows): the config plugin, with no native code of its own. At prebuild it writes the library's
app-lifecycle calls into Expo's `AppDelegate`; on Android the library attaches itself. The library carries no Expo
code, dependency, pod, Gradle module or autolinking entry, so an app without Expo builds none of it.

Verified on an iOS 26.2 simulator (iPhone 17 Pro, Release build) with an Expo 58 app on 0.0.1-rc.30 and rc.39. Android
is not run yet. A simulator run is not device, accessibility or performance qualification.

## Requirements

|                 |                                                                               |
| --------------- | ----------------------------------------------------------------------------- |
| Expo SDK        | 58 (React Native 0.88, React 19.3)                                            |
| React Native    | `>= 0.88.0 < 0.89.0` (the package's peer range)                               |
| React           | `>= 19.0.0`                                                                   |
| Architecture    | **New Architecture on** (there is no old-architecture path)                   |
| Node            | 22.13 or later                                                                |
| Native projects | Continuous Native Generation: `ios/` and `android/` come from `expo prebuild` |
| Navigation peer | none: the router's peers are React and React Native                           |

## Set up

| Step | File                  | Change                                                                                                                                                                                                                                                   |
| ---- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `package.json`        | add `@astryxdesign/react-native` and `@astryxdesign/react-native-expo` (from the same release, or any library version the Expo package's peer range allows)                                                                                              |
| 2    | `app.json`            | add `@astryxdesign/react-native-expo` to `plugins` with `navigation` (the native stack and tab bar) and the capabilities the app uses; with those options in `package.json` `astryx` (as the shell generator reads them), the bare plugin line is enough |
| 3    | `package.json` `main` | point at the app's own entry file instead of `expo-router/entry`                                                                                                                                                                                         |
| 4    | entry file            | `registerRootComponent(App)` from `expo`                                                                                                                                                                                                                 |
| 5    | `App.tsx`             | `AstryxAppRoot` › `NavigationRoot` › tabs and stacks                                                                                                                                                                                                     |
| 6    | `app.json`            | drop the `expo-router` plugin and `experiments.typedRoutes` once no Expo Router code renders                                                                                                                                                             |
| 7    | —                     | `npx expo prebuild`, then build as usual                                                                                                                                                                                                                 |

```sh
npm i @astryxdesign/react-native@<version> @astryxdesign/react-native-expo@<version>
# or the release tarballs: npm i ./astryxdesign-react-native-<version>.tgz ./astryxdesign-react-native-expo-<version>.tgz
```

```json
{
  "main": "src/index.js"
}
```

```json
{
  "expo": {
    "scheme": "myapp",
    "plugins": [
      [
        "@astryxdesign/react-native-expo",
        {"capabilities": ["navigation", "controls"]}
      ]
    ]
  }
}
```

```js
// src/index.js
import {registerRootComponent} from 'expo';
import App from './App';

registerRootComponent(App); // registers "main", the module Expo's generated native project loads
```

`registerRootComponent` registers `main`, so the generated native project needs no change;
`AppRegistry.registerComponent('main', () => App)` works the same. Put the entry file where your build ships source
files: a build that ships only listed folders cannot find a root `index.js`.

```tsx
// src/App.tsx
import React from 'react';
import {AstryxAppRoot, Button, Text} from '@astryxdesign/react-native';
import {
  NavigationRoot,
  ScreenScroll,
  createStack,
  createTabs,
  tabIcon,
  useNavigationOptions,
} from '@astryxdesign/react-native/navigation';
import type {
  LinkingOptions,
  NavigatorScreenParams,
  StackScreenProps,
} from '@astryxdesign/react-native/navigation';

type LibraryStack = {Home: undefined; Item: {id: string}};
type RootTabs = {
  Library: NavigatorScreenParams<LibraryStack> | undefined;
  Profile: undefined;
};

const Tabs = createTabs<RootTabs>();
const Library = createStack<LibraryStack>();

const linking: LinkingOptions<RootTabs> = {
  prefixes: ['myapp://'],
  config: {
    screens: {
      Library: {
        path: 'library',
        initialRouteName: 'Home',
        screens: {Home: '', Item: 'item/:id'},
      },
      Profile: 'me',
    },
  },
};

function HomeScreen({navigation}: StackScreenProps<LibraryStack, 'Home'>) {
  return (
    <ScreenScroll>
      <Button
        label="Open item 42"
        onClick={() => navigation.navigate('Item', {id: '42'})}
      />
    </ScreenScroll>
  );
}

function ItemScreen({route}: StackScreenProps<LibraryStack, 'Item'>) {
  return (
    <ScreenScroll>
      <Text>{`Item ${route.params?.id}`}</Text>
    </ScreenScroll>
  );
}

function ProfileScreen() {
  return <ScreenScroll />;
}

function LibraryTab() {
  const nav = useNavigationOptions();
  return (
    <Library.Navigator render="system" screenOptions={nav.stack}>
      <Library.Screen
        name="Home"
        component={HomeScreen}
        options={{title: 'Library'}}
      />
      <Library.Screen
        name="Item"
        component={ItemScreen}
        options={{title: 'Item'}}
      />
    </Library.Navigator>
  );
}

function Tabbed() {
  const nav = useNavigationOptions();
  return (
    <NavigationRoot linking={linking}>
      <Tabs.Navigator render="system" screenOptions={nav.tabs}>
        <Tabs.Screen
          name="Library"
          component={LibraryTab}
          options={{title: 'Library', tabBarIcon: tabIcon('grid')}}
        />
        <Tabs.Screen
          name="Profile"
          component={ProfileScreen}
          options={{title: 'Profile', tabBarIcon: tabIcon('person')}}
        />
      </Tabs.Navigator>
    </NavigationRoot>
  );
}

export default function App() {
  return (
    <AstryxAppRoot mode="system">
      <Tabbed />
    </AstryxAppRoot>
  );
}
```

`initialRouteName: 'Home'` on a nested stack's linking config gives a deep-linked screen its Back to the stack's root;
without it the linked screen opens alone. Options, the composed header, sheets and the rest of the router are in its
quick start (`src/navigation/README.md` in the package).

No Metro or Babel change is needed: Metro resolves the package through its `exports` map. The import rewrite that
trims bundle size (getting-started guide, "Bundle size") is optional.

## What works with the Astryx router as the root

| Area                                                                            | Result (iOS)                                                                                                                                                                              |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Native stack push / pop                                                         | pass: the platform's navigation controller, glass Back capsule                                                                                                                            |
| Edge back swipe                                                                 | pass (full-width swipe and fling speed not measured)                                                                                                                                      |
| Large title, collapse on scroll                                                 | pass; the header search row stays pinned                                                                                                                                                  |
| Header search (`searchBarOptions`)                                              | pass: the system search field, filters as you type                                                                                                                                        |
| Header buttons with system menus (`headerRightItems`)                           | pass: a native menu with a checked row; a row navigates                                                                                                                                   |
| Glass and blur                                                                  | pass: bar buttons, Back capsule, tab bar, scroll-edge blur                                                                                                                                |
| System tab bar (`createTabs`, `render="system"`)                                | pass: Astryx glyph icons, minimises on scroll                                                                                                                                             |
| Floating header (`Header variant="floating"` over a hidden bar)                 | pass: rest and collapsed states; edge back swipe still works                                                                                                                              |
| BottomSheet over a stack screen; form-sheet route (`nav.sheet`, medium + large) | pass                                                                                                                                                                                      |
| Deep links (cold and warm) through `linking`                                    | pass                                                                                                                                                                                      |
| InlineSheet                                                                     | partial: a grabber drag up moves Collapsed → Expanded and a body drag down returns it; a downward grabber drag at the top stop and the middle stop did not respond (synthetic drags only) |
| Android                                                                         | not run                                                                                                                                                                                   |

Not run in this setup yet: a custom `tabBar`, sheet footers and the keyboard, the floating header's title menu, the
ContextMenu long press (it passed inside Expo Router screens), Android.

### What `expo prebuild` writes

| Platform | Written by the plugin                                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| iOS      | the Podfile helper (`astryx_capabilities(%w[…])`) right after `use_native_modules!`; each listed capability's Info.plist keys and purpose strings |
| Android  | the `astryxCapabilities` Gradle property; each listed capability's permissions and manifest entries (not run in an Expo app yet)                  |

With an `astryx.shell` block in the app's `package.json` (the block the platform's own shell generator reads) the
plugin owns it under Expo, together with the app's `shell/` folder beside it — no plugin option turns this on, and an
app keeps one description whichever shell builds it. The app.json entry can then be the bare line
`"plugins": ["@astryxdesign/react-native-expo"]`: options left out of app.json come from `package.json` `astryx`.

| From the block                                                                        | Written at prebuild                                                                                                                                                                                                                     | The app's Expo config wins when it sets                                             |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `ios.bundleIdentifier`, `android.applicationId`                                       | `ios.bundleIdentifier`, `android.package`                                                                                                                                                                                               | either (then the block's is not used)                                               |
| `version`, `build` (when set)                                                         | `version`, `ios.buildNumber`, `android.versionCode`                                                                                                                                                                                     | any of them                                                                         |
| `orientation.phone`, `ios.devices` (when set)                                         | `orientation`, `ios.supportsTablet`                                                                                                                                                                                                     | either                                                                              |
| `displayName` (when set)                                                              | `CFBundleDisplayName`, Android `app_name` (the label; the project and scheme stay `name`)                                                                                                                                               | `ios.infoPlist.CFBundleDisplayName`                                                 |
| `shell/ios/*.appiconset`, `shell/android/res/mipmap-*`, or `icon` (one 1024×1024 PNG) | the icon sets copied as is (adaptive and monochrome layers included; the template's launcher icons removed first), or both platforms' icons derived from the PNG; `ASSETCATALOG_COMPILER_APPICON_NAME` when `ios.icon` is not `AppIcon` | `icon`, `ios.icon`, `android.icon` or `android.adaptiveIcon`                        |
| `fonts`                                                                               | iOS `UIAppFonts` and project resources, Android `assets/fonts/`; `AstryxLaunchFonts`                                                                                                                                                    | an `expo-font` entry listing a file of the same name (that file is not added twice) |
| `entry`                                                                               | the generated pre-entry `.astryx/` (plural-rules data, the font registry, then the app's entry)                                                                                                                                         | —                                                                                   |
| `localizations`                                                                       | `CFBundleLocalizations`                                                                                                                                                                                                                 | `ios.infoPlist.CFBundleLocalizations`                                               |
| `shell/ios/InfoPlist.xcstrings`                                                       | copied, added as a resource                                                                                                                                                                                                             | `locales`                                                                           |
| `shell/ios/PrivacyInfo.xcprivacy`                                                     | merged with each capability's required-reason entries into Expo's privacy manifest                                                                                                                                                      | its own `ios.privacyManifests` entries are kept and merged                          |
| `ios.entitlements`                                                                    | the entitlements file                                                                                                                                                                                                                   | keys in `ios.entitlements`                                                          |
| `ios.infoPlist`, `ios.backup`, `ios.httpCache`, `links`                               | Info.plist keys, `AstryxBackup`, `AstryxHTTPCache`, the URL schemes, `UIViewControllerBasedStatusBarAppearance` = YES                                                                                                                   | keys in `ios.infoPlist`                                                             |
| `resources`                                                                           | iOS folder references; Android `assets/<name>/`, kept uncompressed                                                                                                                                                                      | —                                                                                   |
| `android.backup`, `httpCache`, `predictiveBack`, `metaData`, `links`                  | backup off plus data-extraction rules (`none`) or on (`system`), the manifest entries, the `MainActivity` intent filters                                                                                                                | an existing meta-data value                                                         |

The block wins over the template's and other plugins' defaults (an `astryx.shell` camera purpose string beats
`expo-camera`'s). Still Expo's: the launch screen (`expo-splash-screen`), `ios.minimumOsVersion`,
`android.minSdkVersion` and `android.properties` (`expo-build-properties`; the package's own minimums still apply), the
default launch module (Expo runs `main`). Profiles: below.

The entry file imports the pre-entry first, so the app draws its fonts and plural rules from the first render:

```js
// src/index.js
import '../.astryx/entry'; // written by prebuild from astryx.shell; it imports the app's entry (shell.entry) last
import {registerRootComponent} from 'expo';
import App from './App';

registerRootComponent(App); // "main", the module Expo's native project starts (the block's launchModule is not read)
```

Keep `.astryx/` out of version control: prebuild writes it again each time. A fresh checkout that has not run a
prebuild (CI running `tsc` or Jest, `expo start` before the first native build) writes it alone with

```sh
npx @astryxdesign/react-native shell --entry-only
```

It writes only `.astryx/` (the same files prebuild writes) and touches no native folder: no `ios/`, `android/`, Pods or
Gradle files. Running it again changes nothing. It applies the block's profiles named by `--profile` (repeatable, or
comma-separated), else those in the `ASTRYX_SHELL_PROFILE` environment variable, else the base block. An app without
an `astryx.shell` block gets an error (exit 2) and nothing is written.

### Profiles at prebuild

`ASTRYX_SHELL_PROFILE` in prebuild's environment applies the block's `profiles` the way the shell generator's
`--profile` does: the same names, applied in order when comma-separated, with the same semantics, and an unknown name
fails the prebuild with the generator's error. No app.json option is involved.

```sh
ASTRYX_SHELL_PROFILE=testing npx expo prebuild --no-install
```

| Profile key                                                                        | Under prebuild                                                                                                                                                  |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `entry`                                                                            | the pre-entry `.astryx/entry.js` imports it (e.g. `index.testing`) instead of the base entry                                                                    |
| `displayName`, `version`, `build`, `icon`, `ios.icon`, `orientation`               | as in the table above, with the profile's value                                                                                                                 |
| `ios.infoPlist` (test-build keys included), `ios.entitlements`, `android.metaData` | merged over the block's                                                                                                                                         |
| `launchModules`, `launchArgumentAliases`                                           | iOS `AstryxLaunchModules` and `AstryxLaunchModuleArguments`; Android meta-data `org.astryx.platform.launchModules` and `org.astryx.platform.launchModuleExtras` |
| `launchModule`                                                                     | not used: Expo runs `main`                                                                                                                                      |

With those keys, the package's Expo host picks the module the way the generated shell does: a launch argument naming
a listed module starts that module instead of `main`, for that launch only. Without an argument, or with a module the
build does not list, `main` runs (an unlisted name logs one line).

| Platform | Launch argument                                                                                                                                                                                                   |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| iOS      | `-AstryxLaunchModule <module>`, or `-<alias> <module>` for an alias in `launchArgumentAliases` (e.g. `xcrun simctl launch <device> <bundle id> -AstryxLaunchModule FixtureMock`, or XCUITest's `launchArguments`) |
| Android  | the intent extra `AstryxLaunchModule` or an alias (`adb shell am start -n <package>/.MainActivity --es AstryxLaunchModule FixtureMock`)                                                                           |

The test harness launch arguments the generated shell reads at launch work under Expo's app delegate too (they ran
there before profiles). On iOS the module is the AppDelegate's `reactNativeFactoryModuleName`, which the plugin writes
as `AstryxAppLifecycle.launchModule(orDefault: "main")` and Expo's scene delegate starts React Native with. On Android
the library sets it on the activity's React delegate before React Native loads (Android 10 / API 29 and later).

Without `ASTRYX_SHELL_PROFILE` (unset or empty), prebuild writes what it wrote before profiles existed. The keys only a
profile writes — the launch-module lists and a test build's Info.plist keys — are also removed from a native project
an earlier profiled prebuild left, so a shipped build made from it never carries them; a value the app's own
`ios.infoPlist` sets stays. A shipped build has no launch-module list, so no launch argument changes its module.

The plugin merges and never replaces (a value the app already sets wins), and running prebuild again changes nothing.

Expo's precompiled modules are off (`ios/Podfile.properties.json` `EXPO_USE_PRECOMPILED_MODULES: "false"`, what
expo-build-properties' `ios.usePrecompiledModules: false` writes): they link against React Native's prebuilt core, and
the library builds the core from source by default, so with them on `pod install` fetches Expo's sources into `Pods/`
and the build fails. Expo's modules build from source beside the core. The plugin leaves the property alone when the
app sets it, and writes nothing with `ios: {"prebuiltCore": true}`.
Capabilities not listed write nothing and link no native code.

### Launch steps under Expo's app delegate

Expo's `AppDelegate` and `SceneDelegate` replace the platform's generated scene delegate. On iOS the plugin writes the
library's app-lifecycle calls (`AstryxAppLifecycle`, the library's platform README "App lifecycle") into the
`AppDelegate` at prebuild, each marked `// @astryx app lifecycle` and written once: `applicationWillLaunch()` first in
`didFinishLaunching`, `reactNativeFactoryModuleName`, and `createRootViewController()` on `ReactNativeDelegate`. They run
the same launch steps: the font warm-up, the saved Light/Dark choice on the window before the first frame, the status
bar settle and forwarding (`AstryxRootViewController` as React Native's root controller when view-controller-based status
bar appearance is on), and the navigation warm-up. A launch argument picks a module a profiled build
lists (Profiles at prebuild). Not carried over: the block's default `launchModule` (Expo runs `main`). Without
`navigation` linked, `createStack` and system
tabs throw at first render, naming the config line.

An AppDelegate that already declares its own `reactNativeFactoryModuleName` or `createRootViewController()` is left as
it is, with a prebuild warning naming the call to add.

With `web` listed, the plugin also writes the sign-in's URL claim (the library's platform README "Opened URLs"), each
line marked `// @astryx open URL claim` and written once: in `SceneDelegate.swift`, `scene(_:openURLContexts:)` hands
Expo only `AstryxOpenURLUnclaimedContexts(URLContexts)`, so the callback reaches neither Expo's subscribers nor Linking;
in `AppDelegate.swift`, `application(_:open:options:)` answers `true` at once when `AstryxOpenURLClaimURL` claims the URL
(for an app delegate UIKit calls without the scene life cycle). An override the app already has gets the call first in
its body; a delegate that is not Swift, or not on Expo's base class, is left as it is with a warning naming the call.
The library changes no method at run time, so these lines are the claim. `web.claimsOpenURL: false` (deprecated, read
for one minor) leaves them out. On Android, Expo's `MainActivity` and `MainApplication` replace
the platform's `AstryxReactActivity` and `AstryxReactApplication`, and no edit is written: the library's own
app-lifecycle callbacks (registered by its process-start initializer for every React Native activity) run the same
steps there: the app's image pipeline after `Application.onCreate`; the saved Light/Dark choice set again after the
activity's own `onCreate` (where `expo-system-ui` applies `userInterfaceStyle`), so the first frame is in the saved style; the status and navigation bar glyphs
following the app's appearance from the first content frame and at every light/dark switch; the root back gate (React
Native's back callback off while nothing in JavaScript can take back, so Android 16 plays its back-to-home animation)
and the keyboard's back press (hides the keyboard, keeps the field focused). The saved choice's launch step, the
font-scale finish, the plain-http rule and the HTTP cache policy already run from the package's process-start
initializer under any activity. The sign-in callback lands in the web capability's own redirect activity, so Linking
never sees it (give `web.callbackScheme` a scheme of its own, not `expo.scheme`). The callbacks do nothing for the
generated shell's classes. An intent extra picks a module a profiled build lists (Profiles at prebuild). Not carried over: the
block's default `launchModule` (Expo runs `main`); the Android shell has no launch font warm-up.

### Plugin options

| Key            | Type         | Purpose                                                                                                                                                          |
| -------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `capabilities` | string array | native capabilities to opt in (`camera`, `controls`, `media`, `microphone`, `navigation`, `pdf`, `photos`, `web`); unknown names fail the prebuild with the list |
| `permissions`  | object       | purpose-string overrides, by option name (`{"camera": "Scan documents"}`)                                                                                        |
| `privacy`      | object       | required-reason API choices a capability names                                                                                                                   |
| `web`          | object       | the web capability's callback scheme and hosts                                                                                                                   |
| `ios`          | object       | `prebuiltCore` (boolean), `hermes` (`"tuned"` or `"stock"`)                                                                                                      |
| `android`      | object       | `fontScaleInPlace`, `cleartextPolicy`, `imagePipeline` (booleans)                                                                                                |
| `extensions`   | string array | platform extension packages or app-relative folders                                                                                                              |

The full shape is `platform/plugin/options.schema.json` in `@astryxdesign/react-native` (the options are the library's,
the same ones its shell generator reads from `package.json` `astryx`); an unknown key fails the prebuild naming the
allowed ones. In an `app.config.ts`, `import type {AstryxPluginOptions} from '@astryxdesign/react-native-expo'`.

### Moving from the library's plugin line

Before this package, the library itself was the config plugin. An app that still lists `@astryxdesign/react-native`
in `plugins` adds one dependency and renames the line, options unchanged:

```sh
npm i @astryxdesign/react-native-expo@<the library's version>
```

```diff
-    "plugins": [["@astryxdesign/react-native", {"capabilities": ["navigation"]}]]
+    "plugins": [["@astryxdesign/react-native-expo", {"capabilities": ["navigation"]}]]
```

For one release the old line still runs this package's plugin when it is installed, printing a deprecation line; without
it the prebuild fails with the same fix. The release after next drops the old line.

## Moving off Expo Router

One router owns the root, the URLs and back handling: the Astryx router. While an app moves, an Expo Router subtree can
stay inside an Astryx tab as a **migration step, not a target setup**:

```tsx
import {ExpoRoot} from 'expo-router';

const ctx = require.context('./legacy-routes', true, /\.tsx$/);

export function LegacyTab() {
  return <ExpoRoot context={ctx} location="/" />;
}
```

| Rule while a subtree remains                                                                                | Why                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Pass `location`, and give the two routers disjoint paths (or let only the Astryx `linking` config own URLs) | both routers listen to incoming URLs; without `location` the subtree read the app's last deep link and showed its unmatched-route screen |
| Keep the `expo-router` config plugin while any Expo Router code renders                                     | without it the subtree's sitemap crashed (the plugin writes the config it reads)                                                         |
| Expect Expo Router's safe-area model inside the subtree                                                     | its screens do not read Astryx insets; a plain screen there sat under the status bar                                                     |

Verified: an Expo Router stack inside an Astryx system tab renders, pushes and pops with the edge back swipe. The
reverse (Astryx screens nested in an Expo Router root) is not verified.

Integrations bound to Expo Router — code that calls its `useNavigation`, `useIsFocused`, `useFocusEffect`, `Link`,
`usePathname` or `useSegments`, dev-client launchers, navigation tracing or screen logging built on its state — read
nothing (or "unfocused") outside an Expo Router tree. Port them to the Astryx router (the same hook names from
`./navigation`; `useRouterState` / `subscribeRouterState` and `navigateToPath` for tooling) or keep them inside the
migration subtree until they are ported. A dependency that still imports `expo-router` can leave it installed and
unused.

## Safe area

`AstryxAppRoot` measures the safe area itself and feeds the insets Astryx surfaces and the router's screens read
(sheets, toasts, bottom bars, `useScreenInsets()`, `ScreenScroll`). `react-native-safe-area-context` is not needed by
the package.

In Astryx screens, read insets with `useInsets()` or pad with `SafeAreaView` from `@astryxdesign/react-native`. Inside
the router's presented screens (modals, sheets, full-screen routes), `react-native-safe-area-context`'s native
`SafeAreaView` pads 0 and its hook keeps the window's insets, because the router adds no per-screen provider of that
library. When a dependency needs that library's native component, wrap its subtree in that library's `SafeAreaProvider`.

## Hermes

| Setting                                                                                                            | Engine in iOS Release                                       |
| ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| default (`"hermes": "tuned"`) with `@astryxdesign/hermes-engine-ios` installed and its version and sha256 matching | the tuned engine (React Native's Hermes at `-O3` + ThinLTO) |
| the engine package absent, or not matching                                                                         | React Native's stock engine                                 |
| `"ios": {"hermes": "stock"}` in the plugin options                                                                 | stock                                                       |
| `ASTRYX_HERMES=stock pod install`                                                                                  | stock, for that install                                     |
| React Native's `HERMES_ENGINE_TARBALL_PATH` set for `pod install`                                                  | that engine (it wins over both)                             |

The tuned engine is optional; Debug builds always keep React Native's debug engine.
