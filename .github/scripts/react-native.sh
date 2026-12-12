#!/usr/bin/env bash
# Copyright (c) Meta Platforms, Inc. and affiliates.
#
# The React Native CI lane's steps: `js`, `ios` or `android`. Lint is the repository's own lint workflow. Run from the
# repository root after `pnpm install`. No step starts a simulator, an
# emulator or a device.
set -euo pipefail

leg="${1:-}"
pkg=packages/react-native
rn() { pnpm -F @astryxdesign/react-native run "$@"; }

# A shell written by `create`, linked to the workspace copy of the package.
make_shell() {
  local dir="${RUNNER_TEMP:-$(mktemp -d)}/rn-ci-shell"
  rm -rf "$dir"
  node "$pkg/platform/cli/index.js" create RnCiShell --dir "$dir" \
    --package "file:$PWD/$pkg" --package-manager pnpm
  echo "$dir"
}

case "$leg" in
  js)
    # ESLint runs in the repository's lint workflow, with the React Native block of eslint.config.mjs.
    rn typecheck
    rn check:generated
    rn check:source
    rn test --ci
    pnpm -F @astryxdesign/react-native-expo run --if-present test
    ;;
  ios)
    dir="$(make_shell)"
    (cd "$dir/ios" && pod install)
    workspace="$(ls -d "$dir"/ios/*.xcworkspace | head -n1)"
    scheme="$(basename "$workspace" .xcworkspace)"
    xcodebuild -workspace "$workspace" -scheme "$scheme" -configuration Debug \
      -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
      CODE_SIGNING_ALLOWED=NO build-for-testing
    ;;
  android)
    dir="$(make_shell)"
    # The wrapper jar is a committed binary that the build runs: it must be the one Gradle publishes for the version
    # the wrapper names. The wrapper then checks the distribution it downloads against distributionSha256Sum.
    wrapper="$dir/android/gradle/wrapper"
    version="$(sed -n 's|^distributionUrl=.*/gradle-\(.*\)-bin\.zip$|\1|p' "$wrapper/gradle-wrapper.properties")"
    [[ -n "$version" ]] || { echo "react-native.sh: no Gradle version in gradle-wrapper.properties" >&2; exit 1; }
    grep -q '^distributionSha256Sum=[0-9a-f]\{64\}$' "$wrapper/gradle-wrapper.properties" ||
      { echo "react-native.sh: gradle-wrapper.properties pins no distributionSha256Sum" >&2; exit 1; }
    expected="$(curl -fsSL --retry 3 "https://services.gradle.org/distributions/gradle-$version-wrapper.jar.sha256")"
    actual="$(sha256sum "$wrapper/gradle-wrapper.jar" | cut -d' ' -f1)"
    [[ "$actual" == "$expected" ]] ||
      { echo "react-native.sh: gradle-wrapper.jar is not Gradle $version's published wrapper ($actual)" >&2; exit 1; }
    (cd "$dir/android" && ./gradlew --no-daemon assembleDebug testDebugUnitTest)
    ;;
  *)
    echo "usage: react-native.sh js|ios|android" >&2
    exit 2
    ;;
esac
