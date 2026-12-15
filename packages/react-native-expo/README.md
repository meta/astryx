# @astryxdesign/react-native-expo

Expo support for `@astryxdesign/react-native`: the Expo config plugin. It has no native code of its own; at
`expo prebuild` it links the listed capabilities, writes their host declarations and writes the library's
app-lifecycle calls into Expo's `AppDelegate` (Android needs none: the library attaches itself). The library carries no
Expo code, so an app without Expo installs nothing of this.

```sh
npm install @astryxdesign/react-native@canary @astryxdesign/react-native-expo@canary
```

Install both from the `canary` tag: `latest` is a placeholder until the first stable release.

```json
{
  "expo": {
    "plugins": [
      [
        "@astryxdesign/react-native-expo",
        {"capabilities": ["navigation", "controls"]}
      ]
    ]
  }
}
```

Then `npx expo prebuild` and build as usual. The setup, what prebuild writes, the launch steps and the options:
[docs/expo.md](docs/expo.md).

| What prebuild writes                                                                                | Where                                                                                                                                                    |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the listed capabilities' native code opted in, and their host declarations                          | the Podfile helper line (or Swift Package Manager products), the Gradle property, Info.plist, the privacy manifest, AndroidManifest                      |
| `astryx.shell` (package.json) applied to Expo's project                                             | identity, icon, fonts, Info.plist keys, entitlements, resources, launch faces, link schemes, the pre-entry                                               |
| the library's app-lifecycle calls (`AstryxAppLifecycle`)                                            | iOS `AppDelegate.swift`: `applicationWillLaunch()`, `reactNativeFactoryModuleName`, `createRootViewController()`, each marked `// @astryx app lifecycle` |
| with `web`: the registered claim (`AstryxOpenURLClaim.h`)                                           | iOS `SceneDelegate.swift` `scene(_:openURLContexts:)` and `AppDelegate.swift` `application(_:open:options:)`, each marked `// @astryx open URL claim`    |
| Expo's precompiled modules off while React Native's core builds from source (the library's default) | `ios/Podfile.properties.json` `EXPO_USE_PRECOMPILED_MODULES`, unless the app set it                                                                      |

- **Versions.** The published plugin's peer on `@astryxdesign/react-native` is the exact version of its own release:
  install both from one release. The plugin checks the library's internal seam revision and names the fix when it does
  not match.
- **Whatever name the library is installed under** (its open name, a registry alias, an npm alias, pnpm's store), the
  plugin finds it.
- **The options are the library's**: the same keys its shell generator reads from `package.json` `astryx`; with that
  block in place, the bare line `"plugins": ["@astryxdesign/react-native-expo"]` is enough. Types for an
  `app.config.ts`: `import type {AstryxPluginOptions} from '@astryxdesign/react-native-expo'`.

Releases at 0.x with the library; see [CHANGELOG.md](CHANGELOG.md).
