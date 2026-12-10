# @astryxdesign/react-native

Astryx for React Native, in one package: the components, the native platform layer with capabilities an app opts in,
the Astryx router, the app-shell generator and a Preview project's runtime. You write JavaScript; the package carries
the native code. Pre-1.0 (`0.1.x`): a minor version may change the API, and every rename or removal is deprecated for
one minor and listed in [CHANGELOG.md](CHANGELOG.md) with its replacement. It is not `@astryxdesign/native`, and a
passing build or test is not native-support, accessibility, performance or device qualification. The
long form of this page is the getting-started guide, [docs/getting-started.md](docs/getting-started.md).

## Install

```sh
npm i ./astryxdesign-react-native-0.0.1-rc.61.tgz   # the release tarball, or pnpm add / yarn add (check its sha256 against the download page first)
npm i @astryxdesign/react-native@canary             # once the package is published
```

Peers: `react >= 19`, `react-native >= 0.88.0 < 0.89.0` with the New Architecture; nothing else unless you import the
deprecated `./navigation-legacy/core` (optional `react-native-safe-area-context`). No navigation peer. Node 22.13 or later. Built JavaScript with type declarations (`lib/`). npm (the default), pnpm and yarn are supported and tested; `create --package-manager pnpm` is one command, as with npm ([guide](docs/getting-started.md#1-install)). Optional tuned iOS Hermes engine (Release only): `@astryxdesign/hermes-engine-ios`. `create` lists it as an optional dependency, so a registry install gets it with nothing to add; from tarballs, put `astryxdesign-hermes-engine-ios-260318099.0.4-o3-thinlto.2.tgz` beside the platform tarball. Release keeps React Native's stock engine when the Hermes version or sha256 does not match; opt out with `"astryx": {"ios": {"hermes": "stock"}}` in `package.json` or `ASTRYX_HERMES=stock pod install`.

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
npx -y --package ./astryxdesign-react-native-0.0.1-rc.61.tgz astryx-react-native create my-app   # from the tarball beside you
npx -y --package @astryxdesign/react-native astryx-react-native create my-app                    # once published; add --package-manager pnpm|yarn to install with it
cd my-app
npx astryx-react-native run ios          # Mac: Xcode; shell, doctor, the Gemfile's CocoaPods + pods, Metro, the simulator
npx astryx-react-native run android      # Mac or Linux: JDK 17 + Android SDK; an emulator or a device
npx astryx-react-native doctor           # Node, Xcode or the JDK, the Android SDK, the registry
npx astryx-react-native shell --check    # later: proves nothing in ios/ or android/ was hand-edited
```

`capabilities` is the native code you link: `camera`, `controls`, `media`, `pdf`, `web`, `navigation`; core (storage,
files, network, haptics, clipboard, permissions, glass, symbols) is always on. Without `controls` sheets take no drag:
`doctor` fails on a component whose native half you left out. Keys: [platform/shell/README.md](platform/shell/README.md). Commit `package.json`, your JavaScript and the app-owned `shell/`
folder (icons, launch screen, privacy manifest, `shell/ios/Podfile.lock`); gitignore `ios/` and `android/`.

## First component

```js
// index.js — the entry; Preview in the host app runs this same registration.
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

## Preview in the host app

**Preview** runs your JavaScript inside the host app on a phone, with no native build of your own, from your dev server or a
bundle URL. Start the dev server on your network (`npx react-native start --host 0.0.0.0`), then in the host app: **Apps → Scan**, or **•••** → **Enter Address…** and paste the bundle URL or `host:port` — no name needed (Astryx build ≥ 64/65); older builds: enter the registered component name (e.g. `App`). The app asks before it runs anything. Only JavaScript runs there.
**Navigation in a Preview project.** Use the Astryx router (`@astryxdesign/react-native/navigation`): its stack and tabs render through native hosts the host app serves to Preview projects. Known gap: Android Preview doesn't run Astryx router projects yet (it serves no native stack or tab bar host); a stack or system tabs there show a message saying so. Safe area comes from `SafeAreaProvider`, `useSafeAreaInsets` and `SafeAreaView` at the package root. In Preview, `react-native-safe-area-context` imports resolve to the package's safe area.
The app's own `AppRegistry` registration runs there (the app's host prelude runs the host check first). Or: `npx
astryx-react-native preview` prints the link, its QR code and the `host:port`, and runs the host check; `preview bundle`
writes a hostable folder (`--single-file`: one self-contained file per platform, for a host that gives every upload its
own URL), and **`preview serve`** is the phone path in one command: it writes that bundle when missing or stale, serves it (static; tunnels: this bundle only, never a dev server) and prints the QR code.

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

| Entry                                                                                                  | What                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.`                                                                                                    | components, themes, hooks, `AstryxAppRoot`, host services, insets, the platform core                                                                                                                                                                                                                                                                |
| `./navigation`                                                                                         | the Astryx router: `createStack`, `createTabs`, `NavigationRoot`, hooks, linking, persistence, Android back                                                                                                                                                                                                                                         |
| `./storage`, `./network`                                                                               | storage, secure storage, files; network state, cookies, client identities                                                                                                                                                                                                                                                                           |
| `./camera`, `./media`, `./web`, `./pdf`, `./controls`                                                  | the opt-in capabilities                                                                                                                                                                                                                                                                                                                             |
| `./theme`, `./styles`, `./i18n`, `./markdown`                                                          | theme objects, style helpers, strings, the Markdown parser                                                                                                                                                                                                                                                                                          |
| `./babel`                                                                                              | the import rewrite — `plugins: ['@astryxdesign/react-native/babel']` in `babel.config.js` (`create` writes it, `doctor` warns without it); without it every root import bundles the whole catalog: guide, "Bundle size"                                                                                                                             |
| `./testing`, `./testing/jest-setup`                                                                    | Jest fakes of the native side                                                                                                                                                                                                                                                                                                                       |
| `./shell`                                                                                              | what the generated pre-entry (`.astryx/entry.js`, written by `npx @astryxdesign/react-native shell`) imports before the app's entry: the font registry derived from the app's font files (`registerShellFonts`, `shellFontRegistry`, `shellFontFaces`, `fontRegistryFromShell`; `AstryxProvider` resolves against it when no `fonts` prop is given) |
| `./contracts.json`, `./contracts/normalize`, `./contract-runner`; `./declarations/*`                   | every native contract the package ships with revisions and hashes, the hash normaliser and the Jest-free device runner of the contract suites; the per-capability host declarations (Expo apps: the config plugin is the `@astryxdesign/react-native-expo` package)                                                                                 |
| `./navigation-legacy`, `AstryxNativeProvider`, `AstryxNativeRoot`                                      | deprecated — the former React Navigation 8 binding, now aliases of the router with no React Navigation dependency, and pass-through providers (all removed in 0.2.0); see the CHANGELOG                                                                                                                                                             |
| `./platform`                                                                                           | deprecated, removed in 0.2.0 — the root's platform names plus 194 internal ones (host plumbing, also on `./host`, and library internals): not an alias of the root. Import from the root; the CHANGELOG (0.1.x, "The package") lists the internal names with their replacements                                                                     |
| `./host`, `./preview/host`, `./simulation`, `./internal`, `./contract`, `./examples`, `./babel/config` | internal: no compatibility promise                                                                                                                                                                                                                                                                                                                  |
| reference                                                                                              | the native platform's objects, views, result vocabulary and capabilities: [platform/README.md](platform/README.md)                                                                                                                                                                                                                                  |
