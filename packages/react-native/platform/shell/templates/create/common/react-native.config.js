// Copyright (c) Meta Platforms, Inc. and affiliates.

// The React Native CLI's project config. `automaticPodsInstallation` (the CLI's default, set here so a CLI that
// changes the default keeps the documented `npm run ios` behaviour): `run-ios` runs `pod install` when the pods are
// missing or the Podfile / native dependencies changed, through the Gemfile beside this file.
module.exports = {
  project: {
    ios: {
      automaticPodsInstallation: true,
    },
  },
};
