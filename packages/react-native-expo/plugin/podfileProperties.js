// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The Podfile properties the plugin writes at prebuild (ios/Podfile.properties.json,
// which Expo's Podfile reads before `use_expo_modules!`).
//
// `EXPO_USE_PRECOMPILED_MODULES` = "false" (what expo-build-properties' `ios.usePrecompiledModules: false` writes): an app
// whose config sets `ios.prebuiltCore: false` builds React Native's core from source (the Podfile line
// astryx_react_native_core(prebuilt: false) sets RCT_USE_PREBUILT_RNCORE=0 inside the target, after `use_expo_modules!`
// ran; the library's platform README, "React Native's core on iOS"), and Expo's precompiled modules are linked against
// the prebuilt core. With the template's default (precompiled on) Expo
// registers its modules from podspecs at `use_expo_modules!`, before the core flips to source, so `pod install` fetches
// Expo's monorepo into Pods/ and the build fails (duplicate Swift files, modules that cannot find ExpoModulesCore). With
// the property set, Expo builds its modules from source beside the core. Written only when the app's config asks for the
// source build (`ios.prebuiltCore: false`; with `true` or unset the core is prebuilt, as Expo expects, and precompiled
// modules work), and never over a value the app's project already has (its own expo-build-properties setting, or a hand
// edit).
//
// Pure: properties in, properties out (podfileProperties.test.cjs).
'use strict';

const PRECOMPILED_MODULES = 'EXPO_USE_PRECOMPILED_MODULES';

/** The Podfile properties with the source-build property filled in when asked (see the file comment); `options` is normalized. */
function applyPodfileProperties(properties, options) {
  const next = {...(properties ?? {})};
  if (options?.ios?.prebuiltCore !== false) return next;
  if (Object.prototype.hasOwnProperty.call(next, PRECOMPILED_MODULES)) return next;
  next[PRECOMPILED_MODULES] = 'false';
  return next;
}

module.exports = {applyPodfileProperties, PRECOMPILED_MODULES};
