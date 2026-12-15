// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The Podfile properties the plugin writes at prebuild (ios/Podfile.properties.json,
// which Expo's Podfile reads before `use_expo_modules!`).
//
// `EXPO_USE_PRECOMPILED_MODULES` = "false" (what expo-build-properties' `ios.usePrecompiledModules: false` writes): the
// library builds React Native's core from source by default (its Podfile helper sets RCT_USE_PREBUILT_RNCORE=0 inside
// the target, after `use_expo_modules!` ran; the library's platform README, "React Native's core on iOS builds from
// source by default"), and
// Expo's precompiled modules are linked against the prebuilt core. With the template's default (precompiled on) Expo
// registers its modules from podspecs at `use_expo_modules!`, before the core flips to source, so `pod install` fetches
// Expo's monorepo into Pods/ and the build fails (duplicate Swift files, modules that cannot find ExpoModulesCore). With
// the property set, Expo builds its modules from source beside the core. Written only when the app keeps the library's
// default (no `ios.prebuiltCore: true`: then the core is prebuilt and precompiled modules work), and never over a value
// the app's project already has (its own expo-build-properties setting, or a hand edit).
//
// Pure: properties in, properties out (podfileProperties.test.cjs).
'use strict';

const PRECOMPILED_MODULES = 'EXPO_USE_PRECOMPILED_MODULES';

/** The Podfile properties with the library's defaults filled in (see the file comment); `options` is normalized. */
function applyPodfileProperties(properties, options) {
  const next = {...(properties ?? {})};
  if (options?.ios?.prebuiltCore === true) return next;
  if (Object.prototype.hasOwnProperty.call(next, PRECOMPILED_MODULES)) return next;
  next[PRECOMPILED_MODULES] = 'false';
  return next;
}

module.exports = {applyPodfileProperties, PRECOMPILED_MODULES};
