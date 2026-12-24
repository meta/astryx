#!/usr/bin/env bash
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Gives CocoaPods' generated XCTest app host (AppHost-AstryxPlatform-Unit-Tests, the host of the platform pod's
# `HostedTests` spec) a scene. UIKit refuses to launch an app built with the iOS 27 SDK that adopts no scene ("UIScene
# life cycle is required for apps built with this SDK": every hosted test aborted at launch on an iOS 27
# simulator, Xcode 27.1), and CocoaPods writes the host's Info.plist without one. A host of the podspec's own (an app
# spec named by `app_host_name`) is no way out: CocoaPods then drops the pod's frameworks from the test bundle's link
# but still links the library into it, while the host force-loads the same library (-ObjC), so the link fails and every
# class would exist twice. So after the XCTest pod install this adds a one-scene UIApplicationSceneManifest to the
# generated Info.plist. No scene delegate: the hosted tests make their own windows in the connected scene. Idempotent;
# the next pod install writes the Info.plist again, so it runs after every XCTest pod install: the generated Podfile's
# post_integrate hook calls it (shell/ios.js), and ios-unit-tests.sh calls it too.
# It also gives the host a photo library purpose string: the photos capability's hosted test (photos/tests/hosted) asks
# for access when the simulator's grant has not reached PhotoKit yet, and iOS ends a process that asks without one.
#
#   platform/scripts/ios-test-host-scene.sh <app-ios-folder>   (the app's ios/ folder)
set -euo pipefail
ios="${1:?usage: ios-test-host-scene.sh <app-ios-folder>}"
plist="$ios/Pods/AppHost-AstryxPlatform-Unit-Tests/AppHost-AstryxPlatform-Unit-Tests-Info.plist"
if [[ ! -f "$plist" ]]; then
  echo "ios-test-host-scene: no generated app host Info.plist at $plist (run the XCTest pod install first: ASTRYX_POD_TESTS=1)" >&2
  exit 1
fi
buddy=/usr/libexec/PlistBuddy
"$buddy" -c 'Delete :UIApplicationSceneManifest' "$plist" >/dev/null 2>&1 || true
"$buddy" -c 'Add :UIApplicationSceneManifest dict' \
  -c 'Add :UIApplicationSceneManifest:UIApplicationSupportsMultipleScenes bool false' \
  -c 'Add :UIApplicationSceneManifest:UISceneConfigurations dict' \
  -c 'Add :UIApplicationSceneManifest:UISceneConfigurations:UIWindowSceneSessionRoleApplication array' \
  -c 'Add :UIApplicationSceneManifest:UISceneConfigurations:UIWindowSceneSessionRoleApplication:0 dict' \
  -c 'Add :UIApplicationSceneManifest:UISceneConfigurations:UIWindowSceneSessionRoleApplication:0:UISceneConfigurationName string Default' \
  "$plist"
"$buddy" -c 'Delete :NSPhotoLibraryUsageDescription' "$plist" >/dev/null 2>&1 || true
"$buddy" -c 'Add :NSPhotoLibraryUsageDescription string "Hosted tests of the platform pod read the photo library of this simulator."' "$plist"
echo "ios-test-host-scene: one-scene manifest and photo library purpose string in $(basename "$plist")"
