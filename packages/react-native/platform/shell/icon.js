// Copyright (c) Meta Platforms, Inc. and affiliates.

// `astryx.shell.icon`: one 1024×1024 PNG, from which the generator derives the app icons both platforms want
// (docs/architecture/app-shell.md §4.1.2) — so an app keeps one picture, not an Xcode icon set and five launcher
// densities. iOS: the asset catalog's single-size app icon (Xcode 14+: one 1024×1024 "universal" image in
// `<set>.appiconset/Contents.json`; Xcode renders every size at build time), written as RGB — App Store Connect refuses
// an app icon with an alpha channel, so a source with a transparent pixel fails here, and an opaque RGBA source is
// flattened to RGB. Android: the legacy launcher bitmaps React Native's template ships, `mipmap-<density>/ic_launcher.png`
// (the picture scaled) and `ic_launcher_round.png` (its inscribed circle), at mdpi 48, hdpi 72, xhdpi 96, xxhdpi 144,
// xxxhdpi 192 — what `android:icon` / `android:roundIcon` name; Android 8+ wraps them in the launcher's shape. Not yet:
// adaptive icons (a foreground + background pair, `mipmap-anydpi-v26`) and iOS 18 dark/tinted appearances — an app that
// needs them keeps its own `shell/ios/<set>.appiconset` / `shell/android/res/mipmap-*` instead, as before, and the two
// are exclusive: `icon` with a hand-kept set fails naming both. Pure: `deriveIcons(buffer)` returns the files; the
// same PNG gives the same bytes anywhere (png.js), which is what `shell --check` compares.
'use strict';

const {decodePng, encodePng, resample, circleMasked, PngError} = require('./png');

const SOURCE_SIZE = 1024;
/** Android's launcher densities and the legacy launcher icon's pixel size at each (48dp). */
const ANDROID_DENSITIES = [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]];

/** The decoded, checked source: 1024×1024, opaque. `label` names the file in errors. */
function readIconSource(buffer, label) {
  let image;
  try {
    image = decodePng(buffer, label);
  } catch (error) {
    if (error instanceof PngError) throw new Error(`astryx.shell.icon: ${error.message}`);
    throw error;
  }
  if (image.width !== SOURCE_SIZE || image.height !== SOURCE_SIZE) throw new Error(`astryx.shell.icon: ${label} is ${image.width}×${image.height}; the app icon is one ${SOURCE_SIZE}×${SOURCE_SIZE} PNG (Xcode and App Store Connect take that size; the launcher sizes are derived from it)`);
  if (image.hasAlpha) throw new Error(`astryx.shell.icon: ${label} has transparent pixels; App Store Connect refuses an app icon with transparency — flatten it on a background first (Android's round icon is cut from it here)`);
  return image;
}

/** The single-size iOS app icon set's Contents.json (one universal 1024×1024 image; Xcode renders the sizes). */
function iosContentsJson(filename) {
  return `${JSON.stringify({images: [{filename, idiom: 'universal', platform: 'ios', size: '1024x1024'}], info: {author: 'xcode', version: 1}}, null, 2)}\n`;
}

/**
 * The derived icon files for a source PNG: `{ios: Map<path under <set>.appiconset/, Buffer|string>, android: Map<path
 * under res/, Buffer>}`. `setName` is the iOS icon set (`astryx.shell.ios.icon`, "AppIcon").
 */
function deriveIcons(buffer, {label = 'icon.png', setName = 'AppIcon'} = {}) {
  const source = readIconSource(buffer, label);
  const ios = new Map();
  const filename = `${setName}-1024.png`;
  ios.set('Contents.json', iosContentsJson(filename));
  ios.set(filename, encodePng(source, {alpha: false}));
  const android = new Map();
  for (const [density, size] of ANDROID_DENSITIES) {
    const scaled = resample(source, size);
    android.set(`mipmap-${density}/ic_launcher.png`, encodePng(scaled, {alpha: false}));
    android.set(`mipmap-${density}/ic_launcher_round.png`, encodePng(circleMasked(scaled)));
  }
  return {ios, android};
}

module.exports = {deriveIcons, readIconSource, iosContentsJson, ANDROID_DENSITIES, SOURCE_SIZE};
