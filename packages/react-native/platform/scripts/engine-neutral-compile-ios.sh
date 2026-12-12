#!/bin/sh
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Lab code: not a support claim. Compiles every engine-neutral iOS module class (ios/**/Astryx*Work.mm and
# ios/**/Astryx*Service.mm: the work behind each module's seam protocol) syntax-only against the iOS Simulator SDK with
# no React Native header on the include path. Another engine links these files without compiling React Native's glue, so
# neither a file nor anything it imports may reach React Native (scripts/check-repository.py checks their own imports on
# every platform; this run also catches what they pull in through other headers). The include path mirrors the pod's
# header map: every platform header as <AstryxPlatform/Name.h>, and each source folder for bare-name imports. Needs
# Xcode's command-line tools (xcrun); exits 0 when every file compiles. `npm run platform:test:native-ios` runs it.
set -eu
cd "$(dirname "$0")/.."
if [ "$(uname -s)" != "Darwin" ] || ! command -v xcrun >/dev/null 2>&1; then
  # A Linux Android build worker has no Apple SDK: the iOS build on a Mac is where this runs.
  echo "engine-neutral-compile-ios: skipped (needs macOS with the Xcode command-line tools)"
  exit 0
fi
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
mkdir "$out/AstryxPlatform"
# Every platform header under the pod's namespace, as CocoaPods' header map resolves <AstryxPlatform/Name.h>.
find ios common/cpp -name '*.h' -not -path '*/tests/*' -not -path 'ios/Tests/*' -not -path 'ios/HostedTests/*' | while IFS= read -r header; do
  ln -sf "$PWD/$header" "$out/AstryxPlatform/$(basename "$header")"
done
set -- -I "$out"
for dir in $(find ios common/cpp -type d -not -path '*/tests' -not -path '*/tests/*' -not -path 'ios/Tests' -not -path 'ios/Tests/*' -not -path 'ios/HostedTests' -not -path 'ios/HostedTests/*'); do
  set -- "$@" -I "$dir"
done
sdk="$(xcrun --sdk iphonesimulator --show-sdk-path)"
files="$(find ios \( -name 'Astryx*Work.mm' -o -name 'Astryx*Service.mm' \) -not -path '*/tests/*' | sort)"
if [ -z "$files" ]; then
  echo "engine-neutral-compile-ios: no Astryx*Work.mm or Astryx*Service.mm file found" >&2
  exit 1
fi
count=0
failed=0
for file in $files; do
  count=$((count + 1))
  if ! xcrun clang++ -fsyntax-only -x objective-c++ -std=c++20 -fobjc-arc -fmodules -fcxx-modules \
    -isysroot "$sdk" -target arm64-apple-ios16.0-simulator "$@" "$file"; then
    echo "engine-neutral-compile-ios: FAIL $file" >&2
    failed=$((failed + 1))
  fi
done
if [ "$failed" -ne 0 ]; then
  echo "engine-neutral-compile-ios: $failed of $count files failed (an engine-neutral file compiles without React Native's headers)" >&2
  exit 1
fi
echo "engine-neutral-compile-ios: PASS ($count files compile without React Native's headers)"
