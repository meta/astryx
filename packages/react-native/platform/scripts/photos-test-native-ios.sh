#!/bin/sh
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Lab code: not a support claim. Compiles and runs the photos capability's native-logic tests on a Mac
# (ios/photos/tests/AstryxPhotoSaveRulesTests.mm) against Foundation and UniformTypeIdentifiers: AstryxPhotoSaveRules.mm
# (the add-only save's opt-in, media type, authorization step and error reasons) has no PhotoKit, UIKit or React Native
# dependency, so its rules run as a plain program — no simulator, no Xcode project. Needs Xcode's command-line tools
# (xcrun); exits 0 when every check passes. `npm run platform:test:native-ios` runs it.
set -eu
cd "$(dirname "$0")/.."
if [ "$(uname -s)" != "Darwin" ] || ! command -v xcrun >/dev/null 2>&1; then
  # A Linux Android build worker has no Apple SDK: the iOS build on a Mac is where these run.
  echo "photos-test-native-ios: skipped (needs macOS with the Xcode command-line tools)"
  exit 0
fi
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
xcrun clang++ -fobjc-arc -ObjC++ -std=c++17 -Wall -Werror \
  -framework Foundation -framework UniformTypeIdentifiers \
  ios/photos/AstryxPhotoSaveRules.mm ios/photos/tests/AstryxPhotoSaveRulesTests.mm -o "$out/AstryxPhotoSaveRulesTests"
"$out/AstryxPhotoSaveRulesTests"
