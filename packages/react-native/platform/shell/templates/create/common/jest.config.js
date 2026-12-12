// Copyright (c) Meta Platforms, Inc. and affiliates.

module.exports = {
  preset: '@react-native/jest-preset',
  // The package is source-only TypeScript under node_modules: let Jest transform it like React Native's own packages.
  // `(?:\\.pnpm/)?` and `[/+@]`: pnpm keeps packages under node_modules/.pnpm/<name with + for />@<version>/, so the
  // same packages are transformed whichever package manager installed them.
  transformIgnorePatterns: ['node_modules/(?!(?:\\.pnpm/)?(@astryxdesign|(jest-)?react-native|@react-native(-community)?)[/+@])'],
  // Every native module absent, every view unregistered, the navigators' stand-ins installed: the app renders in Jest.
  setupFiles: ['@astryxdesign/react-native/testing/jest-setup'],
};
