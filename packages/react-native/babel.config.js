// Copyright (c) Meta Platforms, Inc. and affiliates.

// Babel config for the package's own checks (Jest). Apps that consume the package bundle its sources with their own
// Babel config: this file is not in the published package and Metro does not read it for an app.
// `unstable_transformProfile: 'hermes-stable'` matches the Hermes profile apps on React Native 0.88 ship with, so
// classes stay native classes and generators stay native in tests as on device. The library is not run through
// React Compiler.
module.exports = {
  presets: [['module:@react-native/babel-preset', {unstable_transformProfile: 'hermes-stable'}]],
};
