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
    (cd "$dir/android" && ./gradlew --no-daemon assembleDebug testDebugUnitTest)
    ;;
  *)
    echo "usage: react-native.sh js|ios|android" >&2
    exit 2
    ;;
esac
