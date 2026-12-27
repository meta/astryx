# @astryxdesign/react-native-expo

## Unreleased

- **Breaking: `EXPO_USE_PRECOMPILED_MODULES: "false"` only for an app that asks for React Native's core from source**
  (`ios.prebuiltCore: false` in the plugin options or `package.json` `astryx`); with `true` or unset, Expo's defaults
  apply (the library no longer builds the core from source on its own). Migration: an app that relied on the source
  build sets `ios: {prebuiltCore: false}`. `ios.hermes` has no effect.
- A plain-dependency check (`scripts/plain-dependency-smoke.mjs`): a stock React Native app and a stock Expo app, with
  no shell, config plugin, Podfile helper or Babel plugin, install the packed library and render components (Text,
  Button, TextInput, List, Switch) on Android and iOS; a guard proves the app is plain and that the engine and bundle
  are React Native's own. `npm test` runs its unit tests.
- First canary in this repository: the Expo configuration plugin for `@astryxdesign/react-native`. The package is a
  lab package: it publishes to the `canary` tag only, at the same version as `@astryxdesign/react-native`.
