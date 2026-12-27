#!/usr/bin/env bash
# Copyright (c) Meta Platforms, Inc. and affiliates.
#
# The React Native CI lane's steps: `js`, `ios` or `android`, and `web-snapshots` (the docs' check against core's and
# lab's prop types and exports alone, for a core or lab change outside this package). Lint is the repository's own lint
# workflow. Run from the repository root after `pnpm install`. No step starts a simulator, an emulator or a device.
set -euo pipefail

leg="${1:-}"
pkg=packages/react-native
rn() { pnpm -F @astryxdesign/react-native run "$@"; }

# A shell written by `create`, linked to the workspace copy of the package.
# Prints only the app's folder: `create`'s own output goes to stderr, so the
# caller's `$(make_shell)` captures the path alone.
make_shell() {
  local dir="${RUNNER_TEMP:-$(mktemp -d)}/rn-ci-shell"
  rm -rf "$dir"
  node "$pkg/platform/cli/index.js" create RnCiShell --dir "$dir" \
    --package "file:$PWD/$pkg" --package-manager pnpm >&2
  [[ -d "$dir/RnCiShell/ios" && -d "$dir/RnCiShell/android" ]] ||
    { echo "react-native.sh: create wrote no ios/ and android/ under $dir/RnCiShell" >&2; exit 1; }
  echo "$dir/RnCiShell"
}

case "$leg" in
  js)
    # ESLint runs in the repository's lint workflow, with the React Native block of eslint.config.mjs.
    rn typecheck
    rn check:generated
    rn check:source
    rn test --ci
    # The platform layer: its own TypeScript project and Jest config, and the checks that need only Node (no Xcode,
    # Android SDK or C++ compiler).
    rn platform:typecheck
    rn platform:test --ci
    rn platform:check:spec-rules
    rn platform:check:host-state
    rn platform:check:privacy
    rn platform:check:gesture-a11y
    rn platform:check:readme-api
    rn platform:check:shell
    rn platform:check:consumer-types
    rn platform:test:scripts
    rn platform:test:plugin
    pnpm -F @astryxdesign/react-native-expo run --if-present test
    ;;
  web-snapshots)
    rn check:web-snapshots
    ;;
  ios)
    # The platform builds against the iOS 26 SDK (Xcode 26 or newer). On a runner whose default Xcode is older, the
    # newest installed Xcode 26 or later builds instead.
    if ! xcrun --sdk iphonesimulator --show-sdk-version | grep -qE '^(2[6-9]|[3-9][0-9])\.'; then
      newest="$({ ls -d /Applications/Xcode_[0-9]*.app 2>/dev/null || true; } | { grep -E '/Xcode_(2[6-9]|[3-9][0-9])[.0-9]*\.app$' || true; } | sort -V | tail -n1)"
      [[ -n "$newest" ]] || { echo "react-native.sh: the iOS leg needs Xcode 26 or newer, and none is installed" >&2; exit 1; }
      export DEVELOPER_DIR="$newest/Contents/Developer"
      echo "react-native.sh: building with $(xcodebuild -version | head -n1) ($newest)" >&2
    fi
    dir="$(make_shell)"
    # pod install resolves every pod source file with Ruby's File.realdirpath. Before Ruby 3.4.13, a GC run during
    # that call can return a path with a NUL byte behind a relative symlink (Ruby bug 22479), and CocoaPods then
    # stops with "pathname contains null byte". pnpm's default layout puts every package behind a relative symlink,
    # so the shell's packages are linked again as plain directories before pod install.
    printf 'nodeLinker: hoisted\n' >> "$dir/pnpm-workspace.yaml"
    rm -rf "$dir/node_modules"
    (cd "$dir" && pnpm install)
    link="$(find "$dir/node_modules" -mindepth 1 -type l -not -path '*/.bin/*' -print -quit)"
    [[ -z "$link" ]] || { echo "react-native.sh: $link is still a symlink after the hoisted install" >&2; exit 1; }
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
    (cd "$dir/android" && sh ./gradlew --no-daemon assembleDebug)
    # The JVM unit tests from the source tree (the shell's install is the packed package, which leaves them out), hosted
    # by the same shell; no SDK or no results fails the leg, and each failing test is printed.
    ASTRYX_JVM_APP="$dir" ASTRYX_JVM_REQUIRED=1 sh "$pkg/platform/scripts/android-jvm-tests.sh"
    ;;
  *)
    echo "usage: react-native.sh js|web-snapshots|ios|android" >&2
    exit 2
    ;;
esac
