# @astryxdesign/react-native

Astryx for React Native, in one package: the components, the native platform layer with capabilities an app opts in,
the Astryx router and the app-shell generator. You write JavaScript; the package carries
the native code. This package is in lab: its API is unstable and may change in any release, including patch releases; changes are listed in
[CHANGELOG.md](CHANGELOG.md). Install the `canary` tag. It is not `@astryxdesign/native`, and a
passing build or test is not native-support, accessibility, performance or device qualification. The
long form of this page is the getting-started guide, [docs/getting-started.md](docs/getting-started.md).

Records: `spec:AST-112` (the packages, their entries and lab status) and `spec:AST-142` (the commands).

## Install

```sh
npm install @astryxdesign/react-native@canary   # npm
pnpm add @astryxdesign/react-native@canary      # pnpm
yarn add @astryxdesign/react-native@canary      # yarn
```

Install the `canary` tag: `latest` is a placeholder until the first stable release. An Expo app adds the config plugin
from the same release:

```sh
npm install @astryxdesign/react-native@canary @astryxdesign/react-native-expo@canary
```

Peers: `react >= 19`, `react-native >= 0.88.0 < 0.89.0` with the New Architecture; nothing else. No navigation peer. Node 22.13 or later. The package ships TypeScript source, not built JavaScript: it has no `main` or `types` field; `./babel`, `./babel/config`, `./cli` and `./internal/config-plugin` are plain JavaScript, `./declarations`, `./declarations/*` and `./package.json` are JSON, and every other `exports` entry points at a `.ts` file under `src/` or `platform/src/`, which Metro and Babel (`@react-native/babel-preset`) compile with the app. npm (the default), pnpm and yarn are supported and tested; `create --package-manager pnpm` is one command, as with npm ([guide](docs/getting-started.md#1-install)). The package changes no build setting: the JavaScript engine and how React Native's core is built are React Native's (or Expo's), unless your app's config sets `ios.prebuiltCore` ([guide](docs/getting-started.md#1-install)).

## Start an app

An app on the platform is JavaScript only. Its `ios/` and `android/` are **generated, never committed** (`shell`
writes them) from an `astryx` block in `package.json` that `create` writes (`--template starter`, a two-screen stack;
`tabs`, two drawn tabs; `artifacts-lite`, tabs in a stack opening Markdown; starter and tabs run on Android too; the whole
project is in the [guide](docs/getting-started.md#2-start-an-app)):

```json
"astryx": {
  "capabilities": [],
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
npx astryx-react-native doctor           # Node, the app's setup and capabilities, Xcode or the JDK and the Android SDK, the Metro port
npx astryx-react-native shell --check    # later: proves nothing in ios/ or android/ was hand-edited
```

`capabilities` is the native code you link: `camera`, `media`, `microphone`, `pdf`, `photos` and `web`, opted in, and
`controls` (native controls, drag and swipe surfaces) and `navigation` (the native stack and tab bar), part of core
and linked in every app (listing them links nothing more); core (storage,
files, haptics, clipboard, permissions, glass, symbols) is always on:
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
  ScreenScroll,
  createStack,
  useNavigationOptions,
} from '@astryxdesign/react-native/navigation';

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
tab bar (part of core) on both platforms; unset, the library draws them. Native presentation and
the scroll edge effect stay iOS-only (Android draws the modal). Router: [src/navigation/README.md](src/navigation/README.md).

Every platform object answers a result, never throws — storage, for one:

```ts
import {AstryxStorage} from '@astryxdesign/react-native/storage';
const read = await AstryxStorage.get('draft'); // {ok: true, value: string | null} | {ok: false, reason}
if (read.ok) console.log(read.value ?? 'nothing saved');
else console.log(read.reason); // 'invalid-key' | 'io' | 'no-namespace' | 'no-module' | …
await AstryxStorage.set('draft', 'hello'); // {ok: true} | {ok: false, reason}
```

**Motion runs on the UI thread**, never frame by frame in JS: native hosts and recognizers, the native spring driver, `Animated` with the native driver; JS sets targets and gets settled events (`npm run check:js-motion` in the source repository refuses the JS-driven patterns).

## Tests

A Jest config on React Native 0.88's preset (`@react-native/jest-preset`) installs the package's setup file. The package
ships TypeScript source, so Jest transforms it like React Native's own packages: `@astryxdesign` goes in
`transformIgnorePatterns`' allowed list (the `.pnpm` part covers pnpm's layout). `create` writes this config:

```js
// jest.config.js
module.exports = {
  preset: '@react-native/jest-preset',
  transformIgnorePatterns: [
    'node_modules/(?!(?:\\.pnpm/)?(@astryxdesign|(jest-)?react-native|@react-native(-community)?)[/+@])',
  ],
  setupFiles: ['@astryxdesign/react-native/testing/jest-setup'],
};
```

The same entry gives a theme's icon masks (PNGs, loaded when an icon is drawn, or all at once when code spreads or
enumerates a theme's icon table) the preset's asset transform.

`./testing` scripts the native side (`mockPlatform`, typed doubles per object; a stack test calls `mockNavigationHosts()` first): [platform/README.md § Testing](platform/README.md#testing-testing).

## Entries

| Entry                                                                             | For     | What                                                                                                                                         |
| --------------------------------------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `.`                                                                               | app     | components, themes, hooks, `AstryxAppRoot`, host services, insets, the platform core                                                         |
| `./navigation`                                                                    | app     | the Astryx router: `createStack`, `createTabs`, `NavigationRoot`, hooks, linking, persistence, Android back                                  |
| `./storage`                                                                       | app     | storage, files                                                                                                                               |
| `./camera`, `./controls`, `./media`, `./microphone`, `./pdf`, `./photos`, `./web` | app     | the opt-in capabilities, with `navigation`: native code only where `astryx.capabilities` lists them (`controls` and `navigation`: every app) |
| `./theme`, `./styles`, `./i18n`, `./markdown`                                     | app     | theme objects, style helpers, strings, the Markdown parser                                                                                   |
| `./testing`, `./testing/jest-setup`                                               | app     | Jest fakes of the native side                                                                                                                |
| `./babel`, `./babel/config`                                                       | tooling | the import rewrite for `babel.config.js` (`create` writes it, `doctor` checks it): guide, "Bundle size"                                      |
| `./shell`                                                                         | tooling | what the generated pre-entry (`.astryx/entry.js`) imports before the app's entry: the font registry                                          |
| `./cli`                                                                           | tooling | the command line as a module                                                                                                                 |
| `./declarations`, `./declarations/*`, `./internal/config-plugin`                  | tooling | the host declarations and the config plugin's internals (Expo apps: `@astryxdesign/react-native-expo`)                                       |
| `./package.json`                                                                  | tooling | the package manifest                                                                                                                         |
| `./host`                                                                          | host    | the plumbing the components and the capabilities share with core                                                                             |
| `./internal`, `./contract`                                                        | tooling | internals; no compatibility promise                                                                                                          |
| reference                                                                         |         | the native platform's objects, views, result vocabulary and capabilities: [platform/README.md](platform/README.md)                           |
