# @astryxdesign/react-native

Astryx for React Native, in one package: the components, the native platform layer with capabilities an app opts in,
the Astryx router and the app-shell generator. You write JavaScript; the package carries
the native code. Pre-1.0 (`0.1.x`): a minor version may change the API; a renamed or removed name keeps working for
one minor and is listed in [CHANGELOG.md](CHANGELOG.md) with its replacement. It is not `@astryxdesign/native`, and a
passing build or test is not native-support, accessibility, performance or device qualification. The
long form of this page is the getting-started guide, [docs/getting-started.md](docs/getting-started.md).

Records: `spec:AST-112` (the packages, their entries and lab status) and `spec:AST-142` (the commands).

## Install

```sh
npm i @astryxdesign/react-native@canary   # or pnpm add / yarn add
```

Peers: `react >= 19`, `react-native >= 0.88.0 < 0.89.0` with the New Architecture; nothing else. No navigation peer. Node 22.13 or later. Built JavaScript with type declarations (`lib/`). npm (the default), pnpm and yarn are supported and tested; `create --package-manager pnpm` is one command, as with npm ([guide](docs/getting-started.md#1-install)). Optional tuned iOS Hermes engine (Release only): `@astryxdesign/hermes-engine-ios`. `create` lists it as an optional dependency, so a registry install gets it with nothing to add. Release keeps React Native's stock engine when the Hermes version or sha256 does not match; opt out with `"astryx": {"ios": {"hermes": "stock"}}` in `package.json` or `ASTRYX_HERMES=stock pod install`.

## Start an app

An app on the platform is JavaScript only. Its `ios/` and `android/` are **generated, never committed** (`shell`
writes them) from an `astryx` block in `package.json` that `create` writes (`--template starter`, a two-screen stack;
`tabs`, two drawn tabs; `artifacts-lite`, tabs in a stack opening Markdown; starter and tabs run on Android too; the whole
project is in the [guide](docs/getting-started.md#2-start-an-app)):

```json
"astryx": {
  "capabilities": ["navigation", "controls"],
  "shell": {
    "name": "MyApp",
    "displayName": "My App",
    "ios": {"bundleIdentifier": "com.example.myapp"},
    "android": {"applicationId": "com.example.myapp"}
  }
}
```

```sh
npx -y --package @astryxdesign/react-native@canary astryx-react-native create my-app   # add --package-manager pnpm|yarn to install with it
cd my-app
npx astryx-react-native run ios          # Mac: Xcode; shell, doctor, the Gemfile's CocoaPods + pods, Metro, the simulator
npx astryx-react-native run android      # Mac or Linux: JDK 17 + Android SDK; an emulator or a device
npx astryx-react-native doctor           # Node, Xcode or the JDK, the Android SDK, the registry
npx astryx-react-native shell --check    # later: proves nothing in ios/ or android/ was hand-edited
```

`capabilities` is the native code you link: `camera`, `controls`, `media`, `microphone`, `navigation`, `pdf`, `photos`,
`web`; core (storage, files, haptics, clipboard, permissions, glass, symbols) is always on. Without `controls`
sheets take no drag:
`doctor` fails on a component whose native half you left out. Keys: [platform/shell/README.md](platform/shell/README.md). Commit `package.json`, your JavaScript and the app-owned `shell/`
folder (icons, launch screen, privacy manifest, `shell/ios/Podfile.lock`); gitignore `ios/` and `android/`.

## First component

```js
// index.js — the entry.
import React from 'react';
import {AppRegistry} from 'react-native';
import {AstryxAppRoot} from '@astryxdesign/react-native';
import {App} from './src/App';
const Root = () => (
  <AstryxAppRoot>
    <App />
  </AstryxAppRoot>
);
AppRegistry.registerComponent('MyApp', () => Root);
```

```tsx
// src/App.tsx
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

const Stack = createStack<{Home: undefined}>();

function HomeScreen() {
  return (
    <ScreenScroll>
      <Text>Hello from Astryx</Text>
      <Button label="Tap me" onPress={() => {}} />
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
      </Stack.Navigator>
    </NavigationRoot>
  );
}
```

A pressable takes `onPress` (React Native's name) or `onClick` (core Astryx's): the same press; with both, `onPress`
runs. `AstryxAppRoot` is the one root an app mounts (theme, native hosts, insets, layers). `./navigation` is the Astryx
router, with no third-party navigation dependency: `render="system"` on iOS is the platform's native stack and
tab bar (list `navigation` in `capabilities`) on both platforms; unset, the library draws them. Native presentation and
the scroll edge effect stay iOS-only (Android draws the modal). Router: [src/navigation/README.md](src/navigation/README.md).

Every platform object answers a result, never throws — storage, for one:

```ts
import {AstryxStorage} from '@astryxdesign/react-native/storage';
const read = await AstryxStorage.get('draft'); // {ok: true, value: string | null} | {ok: false, reason}
if (read.ok) console.log(read.value ?? 'nothing saved');
else console.log(read.reason); // 'invalid-key' | 'io' | 'no-namespace' | 'no-module' | …
await AstryxStorage.set('draft', 'hello'); // {ok: true} | {ok: false, reason}
```

**Motion runs on the UI thread**, never frame by frame in JS: native hosts and recognizers, the native spring driver, `Animated` with the native driver; JS sets targets and gets settled events (`npm run check:js-motion` refuses the JS-driven patterns; the rule and its allow-list policy are under "Component rules" in [docs/architecture/rn-library.md](../../docs/architecture/rn-library.md)).

## Tests

A Jest config on React Native 0.88's preset (`@react-native/jest-preset`) installs the package's setup file; the package
ships built JavaScript, so it needs no transform entry (a test drawing a themed icon or spreading an icon table adds
`@astryxdesign` to `transformIgnorePatterns`):

```js
// jest.config.js
module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['@astryxdesign/react-native/testing/jest-setup'],
};
```

A theme's icon masks are PNGs loaded when an icon is drawn: a test that draws a themed icon, or code that spreads or
enumerates a theme's icon table (`{...icons}`, `Object.values(icons)`, which loads every mask), needs the preset's
asset transform for this package too: add `@astryxdesign` to `transformIgnorePatterns`' allowed list.

`./testing` scripts the native side (`mockPlatform`, typed doubles per object; a stack test calls `mockNavigationHosts()` first): [platform/README.md § Testing](platform/README.md#testing-testing).

## Entries

| Entry                                                                             | For          | What                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.`                                                                               | app          | components, themes, hooks, `AstryxAppRoot`, host services, insets, the platform core                                                                                                                                                                                                                                                                                           |
| `./navigation`                                                                    | app          | the Astryx router: `createTabs`, `NavigationRoot`, hooks, linking, persistence, Android back                                                                                                                                                                                                                                                                                   |
| `./unstable/navigation`                                                           | experimental | the stack navigator's whole API: `createStack`, `StackOptions` and the stack option helpers (`stackOptions`, `sheetOptions`, …), `StackHeader` and its parts, `ScreenView`, `ScreenScroll`, `useScreenScrollProps`, `useScreenContentStyle`, `StackActions`, `stackRouter` and the stack screen types; they move to `./navigation` when the web's `NavigationStack` leaves Lab |
| `./storage`                                                                       | app          | storage, files                                                                                                                                                                                                                                                                                                                                                                 |
| `./camera`, `./controls`, `./media`, `./microphone`, `./pdf`, `./photos`, `./web` | app          | the opt-in capabilities, with `navigation`: native code only where `astryx.capabilities` lists them                                                                                                                                                                                                                                                                            |
| `./theme`, `./styles`, `./i18n`, `./markdown`                                     | app          | theme objects, style helpers, strings, the Markdown parser                                                                                                                                                                                                                                                                                                                     |
| `./testing`, `./testing/jest-setup`                                               | app          | Jest fakes of the native side                                                                                                                                                                                                                                                                                                                                                  |
| `./babel`, `./babel/config`                                                       | tooling      | the import rewrite for `babel.config.js` (`create` writes it, `doctor` checks it): guide, "Bundle size"                                                                                                                                                                                                                                                                        |
| `./shell`                                                                         | tooling      | what the generated pre-entry (`.astryx/entry.js`) imports before the app's entry: the font registry                                                                                                                                                                                                                                                                            |
| `./cli`                                                                           | tooling      | the command line as a module                                                                                                                                                                                                                                                                                                                                                   |
| `./declarations`, `./declarations/*`, `./internal/config-plugin`                  | tooling      | the host declarations and the config plugin's internals (Expo apps: `@astryxdesign/react-native-expo`)                                                                                                                                                                                                                                                                         |
| `./package.json`                                                                  | tooling      | the package manifest                                                                                                                                                                                                                                                                                                                                                           |
| `./host`                                                                          | host         | the plumbing the components and the capabilities share with core                                                                                                                                                                                                                                                                                                               |
| `./internal`, `./contract`                                                        | tooling      | internals; no compatibility promise                                                                                                                                                                                                                                                                                                                                            |
| reference                                                                         |              | the native platform's objects, views, result vocabulary and capabilities: [platform/README.md](platform/README.md)                                                                                                                                                                                                                                                             |
