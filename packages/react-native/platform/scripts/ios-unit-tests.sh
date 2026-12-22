#!/usr/bin/env bash
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Runs the platform pod's XCTest target (core's ios/Tests: the security-critical pure functions; where the tree has
# them, the embedder capability's tests: the capability policy's module verdicts and decisions) on an iOS simulator.
#
#   scripts/ios-unit-tests.sh <simulator-udid>
#
# It installs the pods of the example app with the test specs (ASTRYX_POD_TESTS=1), runs the `AstryxPlatform-Unit-Tests`
# scheme and the app-hosted `AstryxPlatform-Unit-HostedTests` (ios/HostedTests: the modal host's hand-down in a real
# window; CocoaPods' generated host, given a scene by ios-test-host-scene.sh as the iOS 27 SDK requires) in Release (CONFIGURATION=…; React Native's prebuilt core lacks the Debug-only symbols a Debug link needs),
# and installs the pods again without it, so the app's project is left as it was.
set -euo pipefail
udid="${1:?usage: scripts/ios-unit-tests.sh <simulator-udid>}"
here="$(cd "$(dirname "$0")" && pwd)"
# The repository's example app (the folder the root `.doc-app` file names) hosts the tests.
[ -f "$here/../../../../.doc-app" ] || { echo "ios-unit-tests: no example app in this checkout (.doc-app)" >&2; exit 2; }
app="$here/../../../../$(head -n1 "$here/../../../../.doc-app")"
ios="$app/ios"
derived="${DERIVED_DATA:-$HOME/Library/Developer/Astryx-platform-unit-tests}"
# The app's ios/ is generated (astryx.shell in its package.json; docs/architecture/app-shell.md): write it first, and
# write it again at the end so the project is left as the generator makes it.
shell() { (cd "$app" && node "$here/../shell/cli.js" >/dev/null); }
shell
# On any exit (also an interrupted run): the app's pods again WITHOUT the test seams (ASTRYX_POD_TESTS compiles them in),
# so the next app build or archive on this machine has none.
restore() {
  shell || true
  (cd "$ios" && env -u ASTRYX_POD_TESTS pod install >/dev/null) || true
}
trap restore EXIT
(cd "$ios" && ASTRYX_POD_TESTS=1 pod install >/dev/null)
# CocoaPods' generated app host for HostedTests adopts no scene, which the iOS 27 SDK requires (ios-test-host-scene.sh).
"$here/ios-test-host-scene.sh" "$ios"
set +e
status=0
: > "$derived.log"
# Core's security functions and the embedder capability's policy functions (SCHEMES overrides, space-separated).
for scheme in ${SCHEMES:-AstryxPlatform-Unit-Tests AstryxPlatform-Unit-HostedTests}; do
  xcodebuild test -workspace "$ios/AstryxNeutralRN.xcworkspace" -scheme "$scheme" -configuration "${CONFIGURATION:-Release}" -destination "id=$udid" -derivedDataPath "$derived" -jobs "${XCODE_JOBS:-4}" >> "$derived.log" 2>&1 || status=$?
done
set -e
grep -E "Test Case .*(passed|failed)|Executed|error:|\*\* TEST" "$derived.log" || true
exit $status
