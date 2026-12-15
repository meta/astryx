#!/bin/sh
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Lab code: not a support claim. Compiles and runs the camera capability's native-logic tests on a Mac
# (ios/camera/tests/AstryxCameraRecordRulesTests.mm) against Foundation: AstryxCameraRecordRules.mm (the recording step
# rules and the app's opt-in to video sound) has no UIKit, AVFoundation or React Native dependency, so its rules run as a
# plain program — no simulator, no Xcode project. Needs Xcode's command-line tools (xcrun); exits 0 when every check
# passes. `npm run platform:test:native-ios` runs it.
set -eu
cd "$(dirname "$0")/.."
if [ "$(uname -s)" != "Darwin" ] || ! command -v xcrun >/dev/null 2>&1; then
  # A Linux Android build worker has no Apple SDK: the iOS build on a Mac is where these run.
  echo "camera-test-native-ios: skipped (needs macOS with the Xcode command-line tools)"
  exit 0
fi
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
xcrun clang++ -fobjc-arc -ObjC++ -std=c++17 -Wall -Werror \
  -framework Foundation \
  ios/camera/AstryxCameraRecordRules.mm ios/camera/tests/AstryxCameraRecordRulesTests.mm -o "$out/AstryxCameraRecordRulesTests"
"$out/AstryxCameraRecordRulesTests"
